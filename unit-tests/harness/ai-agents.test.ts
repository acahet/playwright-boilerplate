import type { Agent } from '#scripts/ai-agents.ts';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  excludedPaths,
  needsAgentsMd,
  parseAgents,
  requiredPaths,
  resolveAgents,
  serializeAgents,
} from '#scripts/ai-agents.ts';
import { applySync, planSync } from '#scripts/sync-ai-skills.ts';
import { checkAiSkills } from '#scripts/check-ai-skills.ts';

describe('parseAgents', () => {
  it('defaults to all and accepts comma-separated subsets in canonical order', () => {
    assert.deepEqual(parseAgents(undefined), ['claude', 'copilot', 'codex']);
    assert.deepEqual(parseAgents('all'), ['claude', 'copilot', 'codex']);
    assert.deepEqual(parseAgents('copilot, claude'), ['claude', 'copilot']);
    assert.deepEqual(parseAgents(['codex']), ['codex']);
  });

  it('rejects unknown and empty selections', () => {
    assert.throws(() => parseAgents('cursor'), /Unknown AI agent "cursor"/);
    assert.throws(() => parseAgents(''), /at least one/);
  });

  it('serializes all agents as "all"', () => {
    assert.equal(serializeAgents(['claude', 'copilot', 'codex']), 'all');
    assert.equal(serializeAgents(['claude', 'copilot']), 'claude,copilot');
  });
});

describe('agent paths', () => {
  it('only a Claude-only project drops AGENTS.md', () => {
    assert.equal(needsAgentsMd(['claude']), false);
    assert.ok(excludedPaths(['claude']).includes('AGENTS.md'));
    assert.ok(!excludedPaths(['claude', 'codex']).includes('AGENTS.md'));
  });

  it('maps each agent to its files', () => {
    assert.deepEqual(excludedPaths(['claude', 'copilot', 'codex']), []);
    assert.ok(excludedPaths(['copilot']).includes('.claude'));
    assert.ok(excludedPaths(['copilot']).includes('CLAUDE.md'));
    assert.ok(excludedPaths(['claude']).includes('.github/prompts'));
    assert.ok(requiredPaths(['codex']).includes('AGENTS.md'));
    assert.ok(requiredPaths(['claude']).includes('.claude/settings.json'));
  });
});

describe('sync and check with a subset of assistants', () => {
  let root: string;
  const write = (rel: string, content: string) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), content);
  };
  const exists = (rel: string) => fs.existsSync(path.join(root, rel));

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-'));
    write(
      '.agents/skills/demo/SKILL.md',
      '---\nname: demo\ndescription: Does a demo. Use it.\n---\n\n# Demo\n'
    );
    write('AGENTS.md', '# Agents\n<!-- skills:start -->\n<!-- skills:end -->\n');
    write('CLAUDE.md', '# Claude\n');
    write('.claude/settings.json', '{}\n');
    write('.claude/scripts/hook.mjs', '\n');
    write('.github/copilot-instructions.md', 'x\n');
  });

  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  const sync = (agents: Agent[]) => {
    const plan = planSync({ root, agents });
    applySync({ root, ...plan, log: () => {} });
  };

  it('generates only the enabled assistants and removes the rest', () => {
    sync(['claude', 'copilot', 'codex']);
    assert.ok(exists('.claude/skills/demo/SKILL.md') && exists('.github/prompts/demo.prompt.md'));
    assert.match(fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8'), /\[`demo`\]/);

    sync(['copilot']);
    assert.ok(!exists('.claude/skills/demo/SKILL.md'));
    assert.ok(exists('.github/prompts/demo.prompt.md'));

    sync(['claude']);
    assert.ok(exists('.claude/skills/demo/SKILL.md'));
    assert.ok(!exists('.github/prompts/demo.prompt.md'));
  });

  it('skips the subagent of a skill that was pruned', () => {
    sync(['claude']);
    assert.ok(!exists('.claude/agents/pom-reviewer.md'));
  });

  it('reports a clean tree after sync, and drift when a disabled assistant is left behind', () => {
    sync(['claude', 'copilot', 'codex']);
    assert.deepEqual(checkAiSkills({ root, agents: ['claude', 'copilot', 'codex'] }), []);

    const problems = checkAiSkills({ root, agents: ['copilot'] });
    assert.ok(problems.some((p) => p.startsWith('excluded: .claude')));
    assert.ok(problems.some((p) => p.startsWith('excluded: CLAUDE.md')));
    assert.ok(problems.some((p) => p === 'stale: .claude/skills/demo/SKILL.md'));
  });

  it('reports missing files that an enabled assistant needs', () => {
    fs.rmSync(path.join(root, '.claude/settings.json'));
    sync(['claude']);
    const problems = checkAiSkills({ root, agents: ['claude'] });
    assert.ok(problems.some((p) => p.startsWith('missing: .claude/settings.json')));
    assert.ok(problems.some((p) => p.startsWith('excluded: .github/copilot-instructions.md')));
  });
});

describe('resolveAgents', () => {
  it('prefers the flag, then the profile, then all', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'profile-'));
    try {
      assert.deepEqual(resolveAgents({ argv: [], root }), ['claude', 'copilot', 'codex']);
      fs.mkdirSync(path.join(root, 'config'));
      fs.writeFileSync(
        path.join(root, 'config/project-profile.json'),
        '{"aiAgents":"claude,codex"}'
      );
      assert.deepEqual(resolveAgents({ argv: [], root }), ['claude', 'codex']);
      assert.deepEqual(resolveAgents({ argv: ['--agents=copilot'], root }), ['copilot']);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
