// Pure helpers for prevent-layer-rewrite.mjs, kept apart from the hook (which runs main() on
// import) so unit-tests/hooks/ can cover them.
import fs from 'node:fs';
import { toPosixRelative } from './guard-paths.mjs';

const LAYERS = ['ui', 'api', 'contract', 'a11y', 'mobile', 'db', 'zap-passive', 'zap-active'];
const LAYER_PLAN = new RegExp(`^docs/test-plans/[^/]+\\.(?:${LAYERS.join('|')})\\.md$`, 'i');

export function isLayerPlan(filePath, cwd) {
  const relative = toPosixRelative(filePath, cwd);
  return relative !== null && LAYER_PLAN.test(relative);
}

// `exists` is injectable for tests.
export function evaluate(payload, { cwd = process.cwd(), exists = fs.existsSync } = {}) {
  const filePath = payload?.tool_input?.file_path;
  if (payload?.tool_name !== 'Write' || typeof filePath !== 'string') return { code: 0 };
  if (!isLayerPlan(filePath, cwd) || !exists(filePath)) return { code: 0 };
  return {
    code: 2,
    message:
      `STOP: \`${filePath}\` already exists for this layer. Do NOT regenerate it from scratch. ` +
      'Read it first and use `Edit` for targeted updates (or ask the user before overwriting).\n',
  };
}
