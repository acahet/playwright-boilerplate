import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../../.claude/scripts/layer-rewrite-guard.mjs';

const cwd = '/home/dev/repo';
const write = (file_path) => ({ tool_name: 'Write', tool_input: { file_path, content: 'x' } });
const run = (payload, exists) => evaluate(payload, { cwd, exists: () => exists });

describe('layer rewrite guard', () => {
  it('allows creating a new layer plan', () => {
    assert.equal(run(write('docs/test-plans/checkout.api.md'), false).code, 0);
  });

  it('allows unrelated paths even when they exist', () => {
    assert.equal(run(write('docs/test-plans/checkout.md'), true).code, 0);
    assert.equal(run(write('docs/test-plans/checkout.other.md'), true).code, 0);
    assert.equal(run(write('src/tests/ui/checkout.ui.md'), true).code, 0);
  });

  it('allows Edit on an existing layer plan', () => {
    const edit = { tool_name: 'Edit', tool_input: { file_path: 'docs/test-plans/checkout.ui.md' } };
    assert.equal(run(edit, true).code, 0);
  });

  it('blocks a blind Write over an existing layer plan with the instruction', () => {
    for (const file of [
      'docs/test-plans/checkout.api.md',
      '/home/dev/repo/docs/test-plans/checkout.a11y.md',
      'docs/test-plans/checkout.zap-passive.md',
    ]) {
      const result = run(write(file), true);
      assert.equal(result.code, 2, file);
      assert.match(result.message, /STOP: `.*` already exists for this layer/);
      assert.match(result.message, /use `Edit` for targeted updates/);
    }
  });
});
