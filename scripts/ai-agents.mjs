// Single source of truth for which AI assistants a project keeps. Used by sync-ai-skills.mjs,
// check-ai-skills.mjs and harness/cleanup-bootstrap.mjs.
//
// The selection lives in config/project-profile.json (`aiAgents`: "all", "claude,copilot" or an
// array) and can be overridden for one run with `--agents=claude,copilot`.
import fs from 'node:fs';
import path from 'node:path';

export const ALL_AGENTS = ['claude', 'copilot', 'codex'];
export const PROFILE_FILE = 'config/project-profile.json';

// Hand-written and generated files owned by each assistant. Codex reads .agents/skills natively
// and AGENTS.md, so it owns nothing of its own. The hook unit tests import .claude/scripts.
export const AGENT_PATHS = {
  claude: ['.claude', 'CLAUDE.md', 'unit-tests/hooks'],
  copilot: ['.github/prompts', '.github/copilot-instructions.md'],
  codex: [],
};

// Files that must exist while an agent is enabled (checked by check-ai-skills.mjs).
export const AGENT_REQUIRED = {
  claude: ['.claude/settings.json', '.claude/scripts', 'CLAUDE.md'],
  copilot: ['.github/copilot-instructions.md'],
  codex: [],
};

/**
 * @param {string | string[] | undefined | null} value "all", "claude,copilot" or an array
 * @returns {string[]} enabled agents in canonical order
 */
export function parseAgents(value) {
  if (value === undefined || value === null) return [...ALL_AGENTS];
  const tokens = (Array.isArray(value) ? value : String(value).split(','))
    .map((token) => String(token).trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0)
    throw new Error('--agents needs at least one of: all, claude, copilot, codex');
  if (tokens.includes('all')) return [...ALL_AGENTS];
  const unknown = tokens.filter((token) => !ALL_AGENTS.includes(token));
  if (unknown.length > 0) {
    throw new Error(
      `Unknown AI agent "${unknown.join('", "')}". Use: all, ${ALL_AGENTS.join(', ')}`
    );
  }
  return ALL_AGENTS.filter((agent) => tokens.includes(agent));
}

export function readProfile(root) {
  const file = path.join(root, PROFILE_FILE);
  if (!fs.existsSync(file)) return {};
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function writeProfile(root, profile) {
  const file = path.join(root, PROFILE_FILE);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(profile, null, 2)}\n`);
}

/** `--agents=` flag > profile `aiAgents` > all. */
export function resolveAgents({ argv = [], root }) {
  const flag = argv.find((arg) => arg.startsWith('--agents='));
  if (flag) return parseAgents(flag.slice('--agents='.length));
  return parseAgents(readProfile(root).aiAgents);
}

/** Canonical value stored in the profile: "all" when every agent is enabled. */
export function serializeAgents(agents) {
  return agents.length === ALL_AGENTS.length ? 'all' : agents.join(',');
}

/** AGENTS.md serves Copilot and Codex; a Claude-only project does not need it. */
export function needsAgentsMd(agents) {
  return agents.includes('copilot') || agents.includes('codex');
}

/** Repo-relative paths owned by assistants that are not enabled. */
export function excludedPaths(agents) {
  const paths = ALL_AGENTS.filter((agent) => !agents.includes(agent)).flatMap(
    (agent) => AGENT_PATHS[agent]
  );
  if (!needsAgentsMd(agents)) paths.push('AGENTS.md');
  return paths;
}

/** Repo-relative paths that must exist for the enabled assistants. */
export function requiredPaths(agents) {
  const paths = agents.flatMap((agent) => AGENT_REQUIRED[agent]);
  if (needsAgentsMd(agents)) paths.push('AGENTS.md');
  return paths;
}
