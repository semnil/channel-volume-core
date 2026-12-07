// sweep-run.test.cjs — tools/mutation/sweep.mjs from its command line to its
// summary: which mutants each rule makes, what the knobs keep, when it refuses
// to give a verdict, what a confirming command does to the survivors, and how
// a run that takes too long is reported.

const assert = require('node:assert/strict');
const { test, after } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawn, spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { shared, tempDir } = require('./helpers.cjs');

const SWEEP = shared('tools', 'mutation', 'sweep.mjs');
const BAIL = shared('tools', 'mutation', 'bail.mjs');
const KNOBS = ['MUTATE_LINES', 'MUTATE_COUNT', 'MUTATE_CONFIRM', 'MUTATE_OPTIONAL', 'MUTATE_SHARD', 'MUTATE_TIMEOUT_MS'];
// A sweep that never ends fails the case rather than holding the suite.
const TIMEOUT = 20000;

const made = [];
// On Windows a box can stay held for a few seconds after the sweep that used
// it has ended: a timeout ends the `sh` a confirming command is given to, and
// what that `sh` started runs on to its own end with the box as its working
// directory. The removal is tried again until it has gone, for up to 10.5 s.
after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 50 });
});

// One site of every rule, and an optional call for the rule asked for by name.
const RULE_SOURCE = [
  'async function all(a, b, list) {',
  '  if (!a) return b;',
  '  if (a === b) {',
  '    return true;',
  '  }',
  '  if (a !== b && b || a) {',
  '    return false;',
  '  }',
  '  const kept = list.filter(Boolean);',
  '  const last = kept[kept.length - 1];',
  '  await last;',
  '  return list.some(Boolean) || list.every(Boolean) || a?.b;',
  '}',
  'module.exports = { all };',
  ''
].join('\n');

const RULE_MUTANTS = [
  'src.js:2    a guard is dropped — if (!a) return b;',
  'src.js:3    a guard body is dropped — if (a === b) {',
  'src.js:6    a guard body is dropped — if (a !== b && b || a) {',
  'src.js:3    a guard is always taken — if (a === b) {',
  'src.js:6    a guard is always taken — if (a !== b && b || a) {',
  'src.js:6    && becomes || — &&',
  'src.js:6    || becomes && — ||',
  'src.js:12   || becomes && — ||',
  'src.js:12   || becomes && — ||',
  'src.js:3    === becomes !== — ===',
  'src.js:6    !== becomes === — !==',
  'src.js:2    a negation is dropped — (!a)',
  'src.js:4    true becomes false — return true;',
  'src.js:7    false becomes true — return false;',
  'src.js:12   some becomes every — .some(',
  'src.js:12   every becomes some — .every(',
  'src.js:9    filter is dropped — .filter(Boolean)',
  'src.js:10   the first is taken for the last — [kept.length - 1]',
  'src.js:11   an await is dropped — await'
];

// Suites, by what they do with the source.
const READS = 'require("./src.js");\n';
// Fails a source that is not the committed one: every mutant is killed.
const KILLS_ALL = 'const fs = require("fs");\nrequire("./src.js");\n'
  + 'process.exit(fs.readFileSync("src.js", "utf8") === fs.readFileSync("pristine.txt", "utf8") ? 0 : 1);\n';
// Fails, or waits 4 s and then passes, where a guard body was dropped.
const WAITS = 'Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 4000);';
const onDroppedBody = (then) => 'const fs = require("fs");\nrequire("./src.js");\n'
  + `if (fs.readFileSync("src.js", "utf8").includes("if (false) {")) { ${then} }\n`;
// Adds a line to runs.log as it starts, then waits for a file named go before
// it reads the source.
const WAITS_FOR_GO = 'const fs = require("fs");\nfs.appendFileSync("runs.log", "run\\n");\n'
  + 'const wait = setInterval(() => { if (fs.existsSync("go")) { clearInterval(wait); require("./src.js"); } }, 10);\n';
// Loaded ahead of the sweep: sends SIGTERM to the sweep itself as soon as it
// has created the tree's marker. With fromIo, the sweep's own code starts only
// once a file system callback has run, and runs from inside it.
const signalAtClaim = (fromIo) => [
  "import fs from 'node:fs';",
  "import { syncBuiltinESMExports } from 'node:module';",
  ...(fromIo ? ["await new Promise((resolve) => fs.stat('.', resolve));"] : []),
  'const open = fs.openSync;',
  'fs.openSync = function (file, ...rest) {',
  '  const fd = open.call(this, file, ...rest);',
  "  if (String(file).endsWith('.mutation-sweep-running')) process.kill(process.pid, 'SIGTERM');",
  '  return fd;',
  '};',
  'syncBuiltinESMExports();',
  ''
].join('\n');
// Loaded ahead of the sweep: `sh` cannot be started, and the start comes back
// with the error given, as it does with ENOENT where `sh` is not on PATH. Every
// other command is started as it would be.
const withoutSh = (error) => [
  "import childProcess from 'node:child_process';",
  "import { syncBuiltinESMExports } from 'node:module';",
  'const spawnSync = childProcess.spawnSync;',
  'childProcess.spawnSync = function (command, ...rest) {',
  "  if (command !== 'sh') return spawnSync.call(this, command, ...rest);",
  `  return { error: ${error}, status: null, signal: null, output: null, pid: 0, stdout: null, stderr: null };`,
  '};',
  'syncBuiltinESMExports();',
  ''
].join('\n');
const WINDOWS_SIGNALS = process.platform === 'win32'
  && 'Windows ends a process a signal is sent to rather than handing the signal to its handler';
// On Windows a suite that sends itself SIGKILL ends with exit status 1, and
// the sweep that started it is told of no signal.
const SIGNAL_ENDS_AS_STATUS = process.platform === 'win32'
  && 'Windows reports a process a signal ended by an exit status, with no signal';
// Why a case whose sweep is given a confirming command does not run here, or
// false where it runs: the sweep hands that command to `sh` and refuses where
// `sh` cannot be started, so the case skips where `sh` is not on PATH, except
// on GitHub Actions.
const NO_SH = process.env.GITHUB_ACTIONS !== 'true'
  && Boolean(spawnSync('sh', ['-c', 'exit 0']).error)
  && 'sh is not on PATH';

// A git tree holding a copy of the sweeper, the source and whatever else the
// case runs, all committed, since the sweep refuses a source that is not.
function box(files = {}) {
  const dir = tempDir('cv-sweep-run-');
  made.push(dir);
  const all = { 'src.js': RULE_SOURCE, 'pristine.txt': RULE_SOURCE, 'suite.js': READS, ...files };
  fs.mkdirSync(path.join(dir, 'tools', 'mutation'), { recursive: true });
  fs.copyFileSync(SWEEP, path.join(dir, 'tools/mutation/sweep.mjs'));
  fs.copyFileSync(BAIL, path.join(dir, 'tools/mutation/bail.mjs'));
  for (const [name, text] of Object.entries(all)) fs.writeFileSync(path.join(dir, name), text);
  const git = (...args) => execFileSync('git', args, { cwd: dir });
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'box');
  // Only the knobs a case names reach its sweep: a sweep running this suite has
  // its own in the environment.
  const envWith = (knobs) => {
    const env = { ...process.env, ...knobs };
    for (const knob of KNOBS) if (!(knob in knobs)) delete env[knob];
    return env;
  };
  return {
    dir,
    raw: (knobs, ...args) => spawnSync('node', ['tools/mutation/sweep.mjs', ...args],
      { cwd: dir, encoding: 'utf8', env: envWith(knobs), timeout: TIMEOUT }),
    sweep: (knobs = {}, ...command) => spawnSync('node',
      ['tools/mutation/sweep.mjs', '.', 'src.js', ...(command.length ? command : ['node', 'suite.js'])],
      { cwd: dir, encoding: 'utf8', env: envWith(knobs), timeout: TIMEOUT }),
    // The sweep of `node suite.js`, started without waiting on it, with node's
    // own options ahead of it and the knobs a case names.
    start: (nodeArgs = [], knobs = {}) => spawn('node',
      [...nodeArgs, 'tools/mutation/sweep.mjs', '.', 'src.js', 'node', 'suite.js'],
      { cwd: dir, env: envWith(knobs) }),
    has: (name) => fs.existsSync(path.join(dir, name)),
    read: (name) => fs.readFileSync(path.join(dir, name), 'utf8'),
    locked: () => fs.existsSync(path.join(dir, '.mutation-sweep-running'))
  };
}

// How a started sweep ended, and what it printed; one that outlasts TIMEOUT is
// killed.
function ended(child) {
  const run = { stdout: '', stderr: '' };
  child.stdout.setEncoding('utf8').on('data', (chunk) => { run.stdout += chunk; });
  child.stderr.setEncoding('utf8').on('data', (chunk) => { run.stderr += chunk; });
  const guard = setTimeout(() => child.kill('SIGKILL'), TIMEOUT);
  return new Promise((resolve) => child.on('close', (status, signal) => {
    clearTimeout(guard);
    resolve({ ...run, status, signal });
  }));
}

const listed = (run, verdict) => run.stdout.split('\n')
  .filter((line) => line.startsWith(verdict)).map((line) => line.slice(10));
const summary = (run) => (run.stdout.match(/^src\.js: .*$/m) || [''])[0];

// A run that ends without measuring anything leaves the source as it was and
// the tree unmarked.
function untouched(b, why) {
  assert.equal(b.read('src.js'), RULE_SOURCE, `${why}: the source is as it was`);
  assert.equal(b.locked(), false, `${why}: the tree is not left marked`);
}

test('each rule makes the mutant it names, and the optional rule only where asked for', () => {
  const b = box();
  const run = b.sweep();
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(listed(run, 'SURVIVED'), RULE_MUTANTS);
  assert.equal(summary(run), 'src.js: 19 mutants, 0 did not parse, 19 run, 0 killed, 19 standing (0 of them hung)');
  assert.match(run.stdout, /src\.js is back as it was/);
  untouched(b, 'a whole sweep');

  const optional = b.sweep({ MUTATE_OPTIONAL: '1' });
  assert.equal(optional.status, 0, optional.stderr);
  assert.deepEqual(listed(optional, 'SURVIVED'),
    [...RULE_MUTANTS, 'src.js:12   an optional call is made unconditional — ?.']);
  for (const value of ['0', 'yes']) {
    const other = b.sweep({ MUTATE_OPTIONAL: value });
    assert.deepEqual(listed(other, 'SURVIVED'), RULE_MUTANTS, `MUTATE_OPTIONAL=${value} adds no rule`);
  }
});

test('a command line that names no tree, source or command is refused', () => {
  const b = box();
  for (const args of [[], ['.'], ['.', 'src.js']]) {
    const run = b.raw({}, ...args);
    assert.equal(run.status, 2, `${JSON.stringify(args)}: ${run.stderr}`);
    assert.match(run.stderr, /^usage: node tools\/mutation\/sweep\.mjs <tree> <source file> <test command…>/);
    untouched(b, JSON.stringify(args));
  }
});

test('a timeout that is not a whole number of milliseconds is refused', () => {
  const b = box();
  for (const value of ['0', '-5', '1.5', 'soon']) {
    const run = b.sweep({ MUTATE_TIMEOUT_MS: value });
    assert.equal(run.status, 2, `${value}: ${run.stderr}`);
    assert.ok(run.stderr.includes(`MUTATE_TIMEOUT_MS wants a whole number of milliseconds, got ${value}`), run.stderr);
    assert.equal(run.stdout, '');
    untouched(b, value);
  }
});

test('a source with uncommitted changes is refused before anything is written', () => {
  const b = box();
  const edited = `${RULE_SOURCE}// an edit not committed\n`;
  fs.writeFileSync(path.join(b.dir, 'src.js'), edited);
  const run = b.sweep();
  assert.equal(run.status, 2, run.stderr);
  assert.match(run.stderr, /src\.js has uncommitted changes; commit or set them aside before sweeping/);
  assert.equal(b.read('src.js'), edited, 'the edit is left as it was');
  assert.equal(b.locked(), false);
});

test('MUTATE_LINES keeps the mutants inside the lines, and refuses a range that is not one', () => {
  const b = box();
  const region = b.sweep({ MUTATE_LINES: '2-3' });
  assert.equal(region.status, 0, region.stderr);
  assert.match(region.stderr, /lines 2-3: 5 of 19 mutants/);
  assert.deepEqual(listed(region, 'SURVIVED'),
    RULE_MUTANTS.filter((line) => /^src\.js:[23] /.test(line)));
  const one = b.sweep({ MUTATE_LINES: '12-12' });
  assert.deepEqual(listed(one, 'SURVIVED'), RULE_MUTANTS.filter((line) => line.startsWith('src.js:12 ')));
  for (const wrong of ['x-3', '3-x', '5-2', '3']) {
    const run = b.sweep({ MUTATE_LINES: wrong });
    assert.equal(run.status, 2, `${wrong}: ${run.stderr}`);
    assert.ok(run.stderr.includes(`MUTATE_LINES wants <first>-<last>, got ${wrong}`), run.stderr);
    assert.equal(run.stdout, '', `${wrong} runs nothing`);
    untouched(b, wrong);
  }
});

test('MUTATE_COUNT sizes a run and runs nothing', () => {
  const b = box({ 'suite.js': 'require("fs").writeFileSync("ran.txt", "");\nrequire("./src.js");\n' });
  const run = b.sweep({ MUTATE_COUNT: '1' });
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stdout, 'src.js: 19 mutants\n');
  assert.equal(b.has('ran.txt'), false, 'no suite was run');
  untouched(b, 'a count');
  const lines = b.sweep({ MUTATE_COUNT: '1', MUTATE_LINES: '6-6' });
  assert.equal(lines.stdout, 'src.js: 5 mutants\n', 'the count is of what the knobs keep');
});

test('a suite with no power over the source, or not green before it, gives no verdict', () => {
  for (const [suite, says] of [
    ['process.exit(0);\n', /the suite passes with src\.js replaced by a throw — it does not read this file/],
    [`${READS}process.exit(1);\n`, /the suite is not green before any mutation is applied \(exit 1\)/]
  ]) {
    const b = box({ 'suite.js': suite });
    const run = b.sweep();
    assert.equal(run.status, 3, run.stderr);
    assert.match(run.stderr, says);
    assert.equal(run.stdout, '', 'and lists nothing');
    untouched(b, suite.trim());
  }
});

test('a suite that cannot be started gives no verdict', () => {
  const b = box();
  const missing = b.sweep({}, 'cv-no-such-command');
  assert.equal(missing.status, 3, missing.stderr);
  assert.match(missing.stderr, /the control run could not be run \(ENOENT\)/);
  assert.equal(missing.stdout, '');
  untouched(b, 'a command that is not there');
});

test('a suite that a signal takes gives no verdict', { skip: SIGNAL_ENDS_AS_STATUS }, () => {
  const b = box({ 'suite.js': 'process.kill(process.pid, "SIGKILL");\n' });
  const taken = b.sweep();
  assert.equal(taken.status, 130, taken.stderr);
  assert.match(taken.stderr, /the control run was stopped by SIGKILL/);
  assert.equal(taken.stdout, '');
  untouched(b, 'a run a signal took');
});

test('a signal sent to the sweep alone ends it once the run in flight has ended', { skip: WINDOWS_SIGNALS }, async () => {
  const b = box({ 'suite.js': WAITS_FOR_GO });
  const runs = () => (b.has('runs.log') ? b.read('runs.log').split('\n').filter(Boolean).length : 0);
  const sweep = b.start();
  const result = ended(sweep);
  while (runs() === 0 && sweep.exitCode === null && sweep.signalCode === null) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  sweep.kill('SIGTERM');
  fs.writeFileSync(path.join(b.dir, 'go'), '');
  const run = await result;
  assert.ok(run.status === 130 && run.signal === null, JSON.stringify(run));
  assert.match(run.stderr, /the sweep was stopped by SIGTERM/);
  assert.equal(run.stdout, '', 'and lists nothing');
  assert.equal(runs(), 1, 'and starts no run after the one in flight');
  untouched(b, 'a sweep a signal ended');
});

for (const [fromIo, where] of [[false, ''], [true, ', where the sweep starts from a file system callback']]) {
  test(`a signal that reaches the sweep as it marks the tree ends it before anything runs${where}`, { skip: WINDOWS_SIGNALS }, async () => {
    const b = box({ 'suite.js': WAITS_FOR_GO, 'signal-at-claim.mjs': signalAtClaim(fromIo) });
    fs.writeFileSync(path.join(b.dir, 'go'), '');
    const run = await ended(b.start(['--import', pathToFileURL(path.join(b.dir, 'signal-at-claim.mjs')).href]));
    assert.ok(run.status === 130 && run.signal === null, JSON.stringify(run));
    assert.match(run.stderr, /the sweep was stopped by SIGTERM/);
    assert.equal(run.stdout, '', 'and lists nothing');
    assert.equal(b.has('runs.log'), false, 'and runs nothing');
    untouched(b, 'a sweep a signal ended as it marked the tree');
  });
}

test('the marker is taken away only where it is still the one the sweep made', () => {
  // Another hand puts its own marker in place while the suite runs: a file of
  // its own, renamed over the sweep's while the sweep's still exists.
  const replaced = box({
    'suite.js': 'const fs = require("fs");\n'
      + 'fs.writeFileSync(".marker-tmp", "someone else\\n");\n'
      + 'fs.renameSync(".marker-tmp", ".mutation-sweep-running");\n' + READS
  });
  const run = replaced.sweep();
  assert.equal(run.status, 0, run.stderr);
  assert.equal(replaced.read('.mutation-sweep-running'), 'someone else\n', 'a marker someone else put down stays');
  assert.match(run.stdout, /src\.js is back as it was/);

  // Another hand takes the marker away: a marker already gone is not an error.
  const gone = box({
    'suite.js': 'const fs = require("fs");\nfs.rmSync(".mutation-sweep-running", { force: true });\n' + READS
  });
  const after = gone.sweep();
  assert.equal(after.status, 0, after.stderr);
  assert.doesNotMatch(after.stderr, /could not take its marker off/);
  assert.equal(gone.locked(), false);
});

test('a confirming command judges the survivors again, where it can', { skip: NO_SH }, () => {
  const dropped = RULE_MUTANTS.filter((line) => line.includes('a guard body is dropped'));
  const rest = RULE_MUTANTS.filter((line) => !dropped.includes(line));
  const b = box({
    'confirm.js': onDroppedBody('process.exit(1);'),
    'idle.js': 'process.exit(0);\n',
    'red.js': `${READS}process.exit(1);\n`
  });

  // It kills what it kills, and the rest stand.
  const confirmed = b.sweep({ MUTATE_CONFIRM: 'node confirm.js' });
  assert.equal(confirmed.status, 0, confirmed.stderr);
  assert.match(confirmed.stderr, /confirming 19 survivors against: node confirm\.js/);
  assert.deepEqual(listed(confirmed, 'SURVIVED'), rest);
  assert.equal(summary(confirmed), 'src.js: 19 mutants, 0 did not parse, 19 run, 2 killed, 17 standing (0 of them hung)');
  untouched(b, 'a confirmed sweep');

  // One that does not execute the source, or is not green, leaves them as found.
  for (const [command, says] of [
    ['node idle.js', /the confirming command does not execute src\.js; the survivors stand as the sweep found them/],
    ['node red.js', /the confirming command is not green before any mutation is applied \(exit 1\); the survivors stand as the sweep found them/]
  ]) {
    const run = b.sweep({ MUTATE_CONFIRM: command });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stderr, says);
    assert.deepEqual(listed(run, 'SURVIVED'), RULE_MUTANTS, `${command} kills nothing`);
    untouched(b, command);
  }
});

test('without a confirming command, or with nothing standing, none is run', { skip: NO_SH }, () => {
  const b = box({
    'ran.js': 'require("fs").writeFileSync("confirm-ran.txt", "");\nrequire("./src.js");\n',
    'strict.js': KILLS_ALL
  });
  const plain = b.sweep();
  assert.doesNotMatch(plain.stderr, /confirming/);
  const none = b.sweep({ MUTATE_CONFIRM: 'node ran.js' }, 'node', 'strict.js');
  assert.equal(none.status, 0, none.stderr);
  assert.equal(summary(none), 'src.js: 19 mutants, 0 did not parse, 19 run, 19 killed, 0 standing (0 of them hung)');
  assert.doesNotMatch(none.stderr, /confirming/);
  assert.equal(b.has('confirm-ran.txt'), false, 'with nothing standing the confirming command is not run');
});

test('a confirming command is refused before anything runs where sh cannot be started', async () => {
  const b = box({
    'suite.js': `require("fs").appendFileSync("runs.log", "run\\n");\n${READS}`,
    'not-there.mjs': withoutSh("Object.assign(new Error('spawnSync sh ENOENT'), { code: 'ENOENT' })"),
    'uncoded.mjs': withoutSh("new Error('sh went away')")
  });
  const ahead = (name) => ['--import', pathToFileURL(path.join(b.dir, name)).href];
  // The error is named by its code, and by its message where it has none.
  for (const [name, error] of [['not-there.mjs', 'ENOENT'], ['uncoded.mjs', 'sh went away']]) {
    const refused = await ended(b.start(ahead(name), { MUTATE_CONFIRM: 'node suite.js' }));
    assert.ok(refused.status === 2 && refused.signal === null, JSON.stringify(refused));
    assert.ok(refused.stderr.includes(`MUTATE_CONFIRM is handed to sh, which could not be started (${error})\n`), refused.stderr);
    assert.equal(refused.stdout, '', 'and lists nothing');
    assert.equal(b.has('runs.log'), false, 'and runs nothing');
    untouched(b, `a sweep refused for want of sh (${error})`);
  }

  // A sweep that only counts, or is given no confirming command, starts no sh.
  const counted = await ended(b.start(ahead('not-there.mjs'), { MUTATE_COUNT: '1', MUTATE_CONFIRM: 'node suite.js' }));
  assert.equal(counted.status, 0, counted.stderr);
  assert.equal(counted.stdout, 'src.js: 19 mutants\n');
  const plain = await ended(b.start(ahead('not-there.mjs')));
  assert.equal(plain.status, 0, plain.stderr);
  assert.doesNotMatch(plain.stderr, /confirming/);
  assert.equal(summary(plain), 'src.js: 19 mutants, 0 did not parse, 19 run, 0 killed, 19 standing (0 of them hung)');
});

test('a run that takes longer than MUTATE_TIMEOUT_MS is reported as hung', () => {
  const dropped = RULE_MUTANTS.filter((line) => line.includes('a guard body is dropped'));
  const b = box({ 'suite.js': onDroppedBody(WAITS) });
  const hung = b.sweep({ MUTATE_TIMEOUT_MS: '1500' });
  assert.equal(hung.status, 0, hung.stderr);
  assert.deepEqual(listed(hung, 'HUNG'), dropped);
  assert.equal(summary(hung), 'src.js: 19 mutants, 0 did not parse, 19 run, 0 killed, 19 standing (2 of them hung)');
  untouched(b, 'a sweep with hung runs');
});

test('a hung run is confirmed like a survivor', { skip: NO_SH }, () => {
  const dropped = RULE_MUTANTS.filter((line) => line.includes('a guard body is dropped'));
  const b = box({
    'suite.js': onDroppedBody(WAITS),
    'kills.js': onDroppedBody('process.exit(1);'),
    'hangs.js': onDroppedBody(WAITS)
  });

  // A confirming command that kills a hung mutant takes it off the hung count.
  const killed = b.sweep({ MUTATE_TIMEOUT_MS: '1500', MUTATE_CONFIRM: 'node kills.js' });
  assert.deepEqual(listed(killed, 'HUNG'), []);
  assert.equal(summary(killed), 'src.js: 19 mutants, 0 did not parse, 19 run, 2 killed, 17 standing (0 of them hung)');

  // One that runs out of time on it kills nothing.
  const still = b.sweep({ MUTATE_TIMEOUT_MS: '1500', MUTATE_CONFIRM: 'node hangs.js' });
  assert.deepEqual(listed(still, 'HUNG'), dropped);
  assert.equal(summary(still), 'src.js: 19 mutants, 0 did not parse, 19 run, 0 killed, 19 standing (2 of them hung)');
  untouched(b, 'a confirmed sweep with hung runs');
});

test('through bail.mjs, a run that outlasts its timeout and ignores the signal ends, and what it started with it', { skip: process.platform === 'win32' && 'bail.mjs refuses Windows' }, async () => {
  // Where a guard body was dropped, the suite ignores SIGTERM, waits, and
  // starts a process that writes late.txt 8 s on.
  const source = 'function f(a) {\n  if (a) {\n    return 1;\n  }\n  return 0;\n}\nmodule.exports = { f };\n';
  const b = box({
    'src.js': source,
    'pristine.txt': source,
    'suite.js': [
      'const fs = require("fs");',
      'require("./src.js");',
      'if (fs.readFileSync("src.js", "utf8").includes("if (false) {")) {',
      '  process.on("SIGTERM", () => {});',
      '  require("child_process").spawn(process.execPath,',
      '    ["-e", "setTimeout(() => require(\'fs\').writeFileSync(\'late.txt\', \'\'), 8000)"], { stdio: "ignore" });',
      '  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 30000);',
      '}',
      ''
    ].join('\n')
  });
  const run = b.sweep({ MUTATE_TIMEOUT_MS: '1000' }, 'node', 'tools/mutation/bail.mjs', '^NEVER$', 'node', 'suite.js');
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(listed(run, 'HUNG'), ['src.js:2    a guard body is dropped — if (a) {']);
  assert.equal(b.read('src.js'), source, 'the source is as it was');
  assert.equal(b.locked(), false, 'and the tree is not left marked');
  await new Promise((resolve) => setTimeout(resolve, 9000));
  assert.equal(b.has('late.txt'), false, 'nothing the hung run started writes after it');
});

