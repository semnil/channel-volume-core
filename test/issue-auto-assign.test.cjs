const assert = require('node:assert/strict');
const { test } = require('node:test');
const groups = require('../groups.json');
const helpers = require('./helpers.cjs');

// The shared test reads the workflow with yq as it loads and runs the
// workflow's step with bash, so where yq is not on PATH or bash does not run it
// is not loaded, and one skipped case stands for it. bash is asked about only
// where yq is there.
const skip = helpers.NO_YQ || helpers.NO_BASH;
if (skip) {
  test('the shared test of the issue auto-assignment workflow', { skip }, () => {});
} else {
  require('../shared/.github/tests/issue-auto-assign.test.cjs');
}

test('only extensions taking the public group receive issue auto-assignment', () => {
  for (const file of ['.github/workflows/issue-auto-assign.yml', '.github/tests/issue-auto-assign.test.cjs']) {
    assert.ok(groups.public.includes(file));
    for (const [name, files] of Object.entries(groups)) {
      if (name !== 'public') assert.ok(!files.includes(file));
    }
  }
});
