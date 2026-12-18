#!/usr/bin/env node
// PreToolUse hook: stops `Write` from blindly regenerating an existing per-layer test plan
// (docs/test-plans/<feature>.<layer>.md, e.g. checkout.a11y.md). Regenerating a plan from scratch
// wastes tokens and discards reviewed content; the agent reads it and uses Edit instead.
//
// Contract (Claude Code hooks):
//   stdin  -- JSON payload: {"tool_name": ..., "tool_input": {"file_path": ...}}
//   exit 0 -- allow the tool call
//   exit 2 -- block the tool call; stderr is fed back to the agent
import { evaluate } from './layer-rewrite-guard.mjs';

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

async function main() {
  let payload;
  try {
    payload = JSON.parse(await readStdin());
  } catch {
    return 0; // malformed payload: never block on hook infrastructure errors
  }
  const { code, message } = evaluate(payload);
  if (message) process.stderr.write(message);
  return code;
}

main().then((code) => process.exit(code));
