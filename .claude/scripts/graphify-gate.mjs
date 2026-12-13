// Pure helpers for the "query Graphify before external research" check in enforce-graphify-first.mjs.
// Kept apart from the hook (which runs main() on import) so unit-tests/hooks/ can cover them.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const STATE_FILE = path.join(os.tmpdir(), 'playwright-agent-graphify-state.json');

// Graphify is the official CLI's `graphify-out/` output (GRAPH_REPORT.md, graph.json) or this
// repository's own `.graphify/` manifest, read with the ordinary file tools.
const GRAPHIFY_PATH = /(^|[\\/\s'"=])(\.graphify|graphify-out)([\\/\s'"]|$)/;
// `graphify query|path|explain ...` run through Bash.
const GRAPHIFY_CLI = /(^|[;&|(\s])graphify\s+(query|path|explain)\b/;
const GRAPHIFY_FIELDS = {
  Read: ['file_path'],
  Grep: ['path', 'glob'],
  Glob: ['path', 'pattern'],
  Bash: ['command'],
};

const WEB_RESEARCH_TOOLS = new Set(['WebSearch', 'WebFetch']);
const BROWSER_EXPLORATION = /^mcp__playwright__browser_(navigate|navigate_back|open)$/;

export function isGraphifyQuery(toolName, toolInput = {}) {
  if (toolName === 'Bash' && GRAPHIFY_CLI.test(String(toolInput.command ?? ''))) return true;
  return (GRAPHIFY_FIELDS[toolName] ?? []).some((field) =>
    GRAPHIFY_PATH.test(String(toolInput[field] ?? ''))
  );
}

export function isExternalExploration(toolName) {
  return WEB_RESEARCH_TOOLS.has(toolName) || BROWSER_EXPLORATION.test(toolName);
}

export function readState(file = STATE_FILE) {
  try {
    const state = JSON.parse(fs.readFileSync(file, 'utf8'));
    return state && typeof state.sessions === 'object' && state.sessions ? state : { sessions: {} };
  } catch {
    return { sessions: {} };
  }
}

export function recordGraphifyQuery(sessionId, file = STATE_FILE, now = new Date()) {
  const state = readState(file);
  state.sessions[sessionId] = now.toISOString();
  fs.writeFileSync(file, JSON.stringify(state, null, 2));
}

export function hasQueriedGraphify(sessionId, file = STATE_FILE) {
  return Boolean(readState(file).sessions[sessionId]);
}

export function graphifyBlockMessage(toolName) {
  return (
    `BLOCKED (Constitution violation): ${toolName} is external research and Graphify has not been ` +
    'looked up in this session. Search and read the local Graphify knowledge graph (graphify-out/GRAPH_REPORT.md, ' +
    'graphify-out/graph.json or .graphify/) or run `graphify query|path|explain` ' +
    'first, and only go to the web or a live browser if it cannot answer the question.\n'
  );
}

export const GRAPHIFY_DIRS = ['graphify-out', '.graphify'].map((dir) =>
  path.join(process.cwd(), dir)
);

export function graphifyMissingMessage(toolName) {
  return (
    `NOTE: ${toolName} allowed because no Graphify index (graphify-out/ or .graphify/) exists in this ` +
    'clone yet. Fall back to Glob/Grep over src/pages/, src/data/, lib/api/endpoints/ and ' +
    'docs/troubleshooting.md first. To build the graph: uv tool install graphifyy && graphify extract .\n'
  );
}

// Returns the hook exit code (0 allow, 2 block) and records the query as a side effect.
// A fresh clone has no graph yet: there is nothing to query, so external research is allowed
// with a message on how to seed it instead of blocking the session.
export function evaluate(payload, file = STATE_FILE, graphifyDirs = GRAPHIFY_DIRS) {
  const toolName = payload.tool_name ?? '';
  const sessionId = payload.session_id ?? 'default';

  if (isGraphifyQuery(toolName, payload.tool_input)) {
    recordGraphifyQuery(sessionId, file);
    return { code: 0 };
  }
  if (isExternalExploration(toolName) && !hasQueriedGraphify(sessionId, file)) {
    if (![graphifyDirs].flat().some((dir) => fs.existsSync(dir)))
      return { code: 0, message: graphifyMissingMessage(toolName) };
    return { code: 2, message: graphifyBlockMessage(toolName) };
  }
  return { code: 0 };
}
