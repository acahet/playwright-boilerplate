// Single source of truth for which AI assistants a project keeps. Used by sync-ai-skills.ts,
// check-ai-skills.ts and harness/cleanup-bootstrap.ts.
//
// The selection lives in config/project-profile.json (`aiAgents`: "all", "claude,copilot" or an
// array) and can be overridden for one run with `--agents=claude,copilot`.
import { parseObject } from './json.ts';
import fs from 'node:fs';
import path from 'node:path';

export interface ProjectProfile {
  aiAgents?: string | string[];
  browsers?: string[];
  apiOnly?: boolean;
  a11y?: boolean;
  zap?: boolean;
  graphify?: boolean;
  boilerplateVersion?: string;
  boilerplateRepo?: string;
  layers?: string[];
  troubleshootPath?: string;
  troubleshootSection?: string;
}

export const ALL_AGENTS = ['claude', 'copilot', 'codex'] as const;
export type Agent = (typeof ALL_AGENTS)[number];
export const PROFILE_FILE = 'config/project-profile.json';

// Hand-written and generated files owned by each assistant. Codex reads .agents/skills natively
// and AGENTS.md, so it owns nothing of its own. The hook unit tests import .claude/scripts, and the
// agent unit tests read .claude/agents.
export const AGENT_PATHS = {
  claude: ['.claude', 'CLAUDE.md', 'unit-tests/hooks', 'unit-tests/agents'],
  copilot: ['.github/prompts', '.github/copilot-instructions.md'],
  codex: [],
};

// Files that must exist while an agent is enabled (checked by check-ai-skills.ts).
export const AGENT_REQUIRED = {
  claude: ['.claude/settings.json', '.claude/scripts', 'CLAUDE.md'],
  copilot: ['.github/copilot-instructions.md'],
  codex: [],
};

export function parseAgents(value?: ProjectProfile['aiAgents'] | null): Agent[] {
  if (value === undefined || value === null) return [...ALL_AGENTS];
  const tokens = (Array.isArray(value) ? value : String(value).split(','))
    .map((token) => String(token).trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0)
    throw new Error('--agents needs at least one of: all, claude, copilot, codex');
  if (tokens.includes('all')) return [...ALL_AGENTS];
  const unknown = tokens.filter((token) => !ALL_AGENTS.some((agent) => agent === token));
  if (unknown.length > 0) {
    throw new Error(
      `Unknown AI agent "${unknown.join('", "')}". Use: all, ${ALL_AGENTS.join(', ')}`
    );
  }
  return ALL_AGENTS.filter((agent) => tokens.includes(agent));
}

export function readProfile(root: string): ProjectProfile {
  const file = path.join(root, PROFILE_FILE);
  if (!fs.existsSync(file)) return {};
  const profile = parseObject(fs.readFileSync(file, 'utf8'));
  const { aiAgents } = profile;
  if (
    aiAgents != null &&
    typeof aiAgents !== 'string' &&
    !(Array.isArray(aiAgents) && aiAgents.every((item) => typeof item === 'string'))
  )
    throw new TypeError('Invalid aiAgents in ' + PROFILE_FILE);
  for (const key of ['apiOnly', 'a11y', 'zap', 'graphify']) {
    if (key in profile && typeof profile[key] !== 'boolean')
      throw new TypeError('Invalid ' + key + ' in ' + PROFILE_FILE);
  }
  if (
    'browsers' in profile &&
    !(Array.isArray(profile.browsers) && profile.browsers.every((item) => typeof item === 'string'))
  )
    throw new TypeError('Invalid browsers in ' + PROFILE_FILE);
  if ('boilerplateVersion' in profile && typeof profile.boilerplateVersion !== 'string')
    throw new TypeError('Invalid boilerplateVersion in ' + PROFILE_FILE);
  return profile;
}

export function writeProfile(root: string, profile: ProjectProfile) {
  const file = path.join(root, PROFILE_FILE);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(profile, null, 2)}\n`);
}

/** `--agents=` flag > profile `aiAgents` > all. */
export function resolveAgents({ argv = [], root }: { argv?: string[]; root: string }) {
  const flag = argv.find((arg) => arg.startsWith('--agents='));
  if (flag) return parseAgents(flag.slice('--agents='.length));
  return parseAgents(readProfile(root).aiAgents);
}

/** Canonical value stored in the profile: "all" when every agent is enabled. */
export function serializeAgents(agents: Agent[]) {
  return agents.length === ALL_AGENTS.length ? 'all' : agents.join(',');
}

/** AGENTS.md serves Copilot and Codex; a Claude-only project does not need it. */
export function needsAgentsMd(agents: Agent[]) {
  return agents.includes('copilot') || agents.includes('codex');
}

/** Repo-relative paths owned by assistants that are not enabled. */
export function excludedPaths(agents: Agent[]) {
  const paths = ALL_AGENTS.filter((agent) => !agents.includes(agent)).flatMap(
    (agent) => AGENT_PATHS[agent]
  );
  if (!needsAgentsMd(agents)) paths.push('AGENTS.md');
  return paths;
}

/** Repo-relative paths that must exist for the enabled assistants. */
export function requiredPaths(agents: Agent[]) {
  const paths = agents.flatMap((agent) => AGENT_REQUIRED[agent]);
  if (needsAgentsMd(agents)) paths.push('AGENTS.md');
  return paths;
}
