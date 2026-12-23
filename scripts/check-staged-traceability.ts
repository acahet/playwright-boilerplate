import { execFileSync } from 'node:child_process';
import path from 'node:path';
import ts from 'typescript';

const tag = /^@(?:BR|TC)-\d+$/;

function isReference(comment: string): boolean {
  const text = comment.replace(/^\/\/+|^\/\*+|\*\/$/g, '').trim();
  if (tag.test(text)) return true;
  const ticket = /^ticket:\s*(\S+)$/i.exec(text)?.[1];
  if (!ticket) return false;
  if (/^[A-Z][A-Z0-9]+-\d+$/.test(ticket)) return true;
  const url = URL.parse(ticket);
  return !!url && /^https?:$/.test(url.protocol) && url.pathname.length > 1;
}

function hasTag(node: ts.Node): boolean {
  if (ts.isCallExpression(node) && /^test(?:\.describe)?$/.test(node.expression.getText())) {
    const options = node.arguments[1];
    if (options && ts.isObjectLiteralExpression(options)) {
      for (const prop of options.properties) {
        if (!ts.isPropertyAssignment(prop) || prop.name.getText() !== 'tag') continue;
        const value = prop.initializer;
        const tags = ts.isArrayLiteralExpression(value) ? value.elements : [value];
        if (tags.some((item) => ts.isStringLiteralLike(item) && tag.test(item.text))) return true;
      }
    }
  }
  return ts.forEachChild(node, (child) => hasTag(child) || undefined) ?? false;
}

// lint-staged supplies absolute paths. Read only the index, even for partially staged specs.
for (const file of process.argv.slice(2)) {
  const name = path.relative(process.cwd(), file).split(path.sep).join('/');
  const source = execFileSync('git', ['show', ':./' + name], { encoding: 'utf8' });
  const header = ts.getLeadingCommentRanges(source, 0) ?? [];
  if (header.some(({ pos, end }) => isReference(source.slice(pos, end)))) continue;
  if (hasTag(ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true))) continue;
  console.error(
    `Missing traceability tag/ticket URL in ${name}. Add @BR-12 or @TC-34 alongside the suite tag, ` +
      'or add a file header like // Ticket: https://tracker.example/issues/123 before committing.'
  );
  process.exitCode = 1;
}
