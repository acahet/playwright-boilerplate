#!/usr/bin/env node
// PreToolUse hook: the agent queries the local Graphify graph before any web research
// (WebSearch, WebFetch) or live browser exploration (Playwright MCP navigate).
//
// Contract (Claude Code hooks):
//   stdin  -- JSON payload: {"session_id": ..., "tool_name": ..., "tool_input": {...}}
//   exit 0 -- allow the tool call
//   exit 2 -- block the tool call; stderr is fed back to the agent
import { evaluate } from './graphify-gate.mjs';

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
  try {
    const { code, message } = evaluate(payload);
    if (message) process.stderr.write(message);
    return code;
  } catch {
    return 0; // unwritable temp state must not block the agent
  }
}

main().then((code) => process.exit(code));
