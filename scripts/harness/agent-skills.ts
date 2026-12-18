// Keeps the Claude Code subagents in .claude/agents/ in step with the skills a project has: each
// subagent lists its skills twice, under `skills:` in the frontmatter (preloaded by Claude Code) and
// in its read-first list (`` - `.agents/skills/<name>/SKILL.md` ``), and stops when a listed file is
// missing. `setup:cleanup` drops a skill it prunes; `layer:add` puts it back.
// unit-tests/agents/agent-skills.test.ts checks the subagents themselves.

export const AGENTS_DIR = '.claude/agents';

/** The plan format filled in. The QA subagents read it, so cleanup and update never lose it. */
export const REFERENCE_PLAN = 'docs/test-plans/example-order-checkout.md';

export const READ_FIRST = 'Your first action is to read these files completely:';

const HEADER = /^---\r?\n[\s\S]*?\r?\n---\r?\n/;
const readLine = (skill: string) => `- \`.agents/skills/${skill}/SKILL.md\``;

/** The skills under `skills:` in a subagent's frontmatter, in order. */
export function preloadedSkills(source: string) {
  const header = HEADER.exec(source)?.[0] ?? '';
  const list = /^skills:[ \t]*\r?\n((?:[ \t]+- .*\r?\n)*)/m.exec(header)?.[1] ?? '';
  return [...list.matchAll(/^[ \t]+- (\S+)/gm)].map((match) => match[1] ?? '');
}

/**
 * Removes one skill from a subagent: its item under `skills:` (and the key once the list is empty)
 * and its line in the read-first list. Everything else is left untouched.
 */
export function dropSkillFromAgent(source: string, skill: string) {
  const header = HEADER.exec(source)?.[0];
  if (!header) return source;
  const frontmatter = header
    .replace(new RegExp(String.raw`^[ \t]+- ${skill}[ \t]*\r?\n`, 'm'), '')
    .replace(/^skills:[ \t]*\r?\n(?![ \t]+- )/m, '');
  const body = source
    .slice(header.length)
    .replace(new RegExp(String.raw`^- \`\.agents/skills/${skill}/SKILL\.md\`[ \t]*\r?\n`, 'm'), '');
  return frontmatter + body;
}

/**
 * Puts `skill` back into a subagent when `reference`, the boilerplate's copy of the same subagent,
 * preloads it. It goes where the reference has it: after the closest earlier skill the project
 * still lists, else first, in both the `skills:` list and the read-first list. Returns `source`
 * unchanged when the reference does not preload the skill or the subagent already does.
 */
export function addSkillToAgent(source: string, reference: string, skill: string) {
  const wanted = preloadedSkills(reference);
  const current = preloadedSkills(source);
  const header = HEADER.exec(source)?.[0];
  if (!header || !wanted.includes(skill) || current.includes(skill)) return source;
  const eol = header.includes('\r\n') ? '\r\n' : '\n';
  const after = wanted
    .slice(0, wanted.indexOf(skill))
    .reverse()
    .find((name) => current.includes(name));

  let frontmatter: string;
  if (after) {
    frontmatter = header.replace(
      new RegExp(String.raw`^[ \t]+- ${after}[ \t]*\r?\n`, 'm'),
      (line) => `${line}  - ${skill}${eol}`
    );
  } else if (/^skills:/m.test(header)) {
    frontmatter = header.replace(/^skills:[ \t]*\r?\n/m, (line) => `${line}  - ${skill}${eol}`);
  } else {
    frontmatter = header.replace(
      /\r?\n---\r?\n$/,
      (end) => `${eol}skills:${eol}  - ${skill}${end}`
    );
  }

  let body = source.slice(header.length);
  const afterLine = after ? `${readLine(after)}${eol}` : undefined;
  if (afterLine && body.includes(afterLine)) {
    body = body.replace(afterLine, `${afterLine}${readLine(skill)}${eol}`);
  } else {
    const start = body.indexOf(READ_FIRST);
    const first = start === -1 ? -1 : body.indexOf('\n- `', start);
    if (first !== -1) {
      body = `${body.slice(0, first + 1)}${readLine(skill)}${eol}${body.slice(first + 1)}`;
    }
  }
  return frontmatter + body;
}
