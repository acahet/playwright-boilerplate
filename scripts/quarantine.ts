import ts from 'typescript';

function field(object: ts.Node | undefined, key: string) {
  if (!object || !ts.isObjectLiteralExpression(object)) return;
  for (const prop of object.properties) {
    if (
      ts.isPropertyAssignment(prop) &&
      (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)) &&
      prop.name.text === key
    )
      return prop.initializer;
  }
}

function literal(node: ts.Node | undefined) {
  return node && ts.isStringLiteralLike(node) ? node.text : '';
}

function quarantineAnnotations(options: ts.Node | undefined) {
  const value = field(options, 'annotation');
  const annotations = value && ts.isArrayLiteralExpression(value) ? value.elements : [value];
  return annotations.filter((item) => literal(field(item, 'type')) === 'quarantine');
}

function checkAnnotation(matching: (ts.Node | undefined)[], today: string) {
  const description = literal(field(matching[0], 'description'));
  const match =
    /^owner=@[\w][\w.-]*;\s*until=(\d{4}-\d{2}-\d{2});\s*issue=(#\d+|[A-Z][A-Z0-9]*-\d+|https?:\/\/[^/\s]+\/\S+)$/.exec(
      description
    );
  if (matching.length !== 1 || !match)
    return "Add one annotation: { type: 'quarantine', description: 'owner=@handle; until=YYYY-MM-DD; issue=#123' } to this test.";
  const until = match[1];
  const date = new Date(until + 'T00:00:00Z');
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== until)
    return `Invalid quarantine date ${until}. Use a real YYYY-MM-DD date.`;
  if (until < today)
    return `Quarantine expired on ${until} (${match[2]}). Fix and re-enable the test.`;
}

export function quarantineViolations(
  source: string,
  today = new Date().toISOString().slice(0, 10)
) {
  const file = ts.createSourceFile('input.spec.ts', source, ts.ScriptTarget.Latest, true);
  const errors: string[] = [];

  function visit(node: ts.Node, annotated = false): void {
    if (ts.isCallExpression(node)) {
      const call = node.expression
        .getText()
        .replace(/\s/g, '')
        .replace(/\[['"](skip|fixme)['"]\]/g, '.$1');
      const modifier = /^test(?:\.describe(?:\.(?:serial|parallel))?)?\.(skip|fixme)$/.test(call);
      const declaration =
        call === 'test' || call === 'test.only' || (modifier && node.arguments.length >= 3);
      const annotations =
        declaration && node.arguments.length >= 3 ? quarantineAnnotations(node.arguments[1]) : [];
      if (annotations.length || (modifier && (declaration || !annotated))) {
        const error = checkAnnotation(annotations, today);
        if (error) {
          const { line } = file.getLineAndCharacterOfPosition(node.getStart());
          errors.push(`${line + 1} [quarantine] ${call}: ${error}`);
        }
      }
      // Only a test's own callback inherits its metadata. A suite or sibling cannot supply it.
      if (declaration) {
        const body = node.arguments.at(-1);
        if (body) visit(body, annotations.length > 0);
        return;
      }
    }
    ts.forEachChild(node, (child) => visit(child, annotated));
  }
  visit(file);
  return errors;
}
