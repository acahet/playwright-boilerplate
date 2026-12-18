// Verifies the AI assistant entry points for the assistants enabled in config/project-profile.json
// (`aiAgents`, default all) or `--agents=claude,copilot`:
//   - generated skill stubs, subagents, prompts and the AGENTS.md index match .agents/skills
//   - every file an enabled assistant needs exists (see AGENT_REQUIRED in ai-agents.ts)
//   - nothing of a disabled assistant is left behind (run `npm run setup:cleanup`)
//
//   node scripts/check-ai-skills.ts [--agents=claude,copilot]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Agent, excludedPaths, requiredPaths, resolveAgents } from './ai-agents.ts';
import { planSync, ROOT } from './sync-ai-skills.ts';

/** Returns one message per problem, or an empty list when everything is in sync. */
export function checkAiSkills({ root = ROOT, agents }: { root?: string; agents: Agent[] }) {
  const problems = [];
  for (const file of requiredPaths(agents)) {
    if (!fs.existsSync(path.join(root, file))) {
      problems.push(
        `missing: ${file} (required by the enabled AI assistants: ${agents.join(', ')})`
      );
    }
  }
  for (const file of excludedPaths(agents)) {
    if (fs.existsSync(path.join(root, file))) {
      problems.push(
        `excluded: ${file} belongs to a disabled AI assistant; run \`npm run setup:cleanup -- --agents=${agents.join(',')}\``
      );
    }
  }
  // An AGENTS.md that must exist but is missing makes the index unreadable; report it once above.
  if (problems.some((problem) => problem.startsWith('missing: AGENTS.md'))) return problems;
  const { outdated, stale } = planSync({ root, agents });
  problems.push(...outdated.map(([file]) => `out of date: ${file}`));
  problems.push(...stale.map((file) => `stale: ${file}`));
  return problems;
}

function main() {
  const agents = resolveAgents({ argv: process.argv.slice(2), root: ROOT });
  const problems = checkAiSkills({ agents });
  if (problems.length === 0) {
    console.log(`AI skill entry points are in sync with .agents/skills (${agents.join(', ')}).`);
    return;
  }
  problems.forEach((problem) => console.error(problem));
  console.error('Run `npm run ai:skills:sync` and commit the result.');
  process.exit(1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
