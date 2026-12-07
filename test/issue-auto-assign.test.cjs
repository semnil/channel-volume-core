const assert = require('node:assert/strict');
const { test } = require('node:test');
const groups = require('../groups.json');
const { NO_YQ } = require('./helpers.cjs');

// The shared test reads the workflow with yq as it loads, so where yq is not
// on PATH it is not loaded, and one skipped case stands for it.
if (NO_YQ) {
  test('the shared test of the issue auto-assignment workflow', { skip: NO_YQ }, () => {});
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
