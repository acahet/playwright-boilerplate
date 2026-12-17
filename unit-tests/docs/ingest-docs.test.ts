import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { OUTPUT_DIR, ingestDocs, scanPii } from '#scripts/docs/ingest-docs.ts';

describe('scanPii', () => {
  it('flags emails, phone numbers and secrets by line without returning the value', () => {
    const text = 'ok\nmail jane.doe@example.com\ncall +39 02 1234 5678\napi_key = abcdef123456';
    assert.deepEqual(scanPii(text), [
      { kind: 'email', line: 2 },
      { kind: 'phone', line: 3 },
      { kind: 'secret', line: 4 },
    ]);
  });

  it('leaves plain requirements text alone', () => {
    assert.deepEqual(scanPii('The user can reset the password within 24 hours (v1.2.3).'), []);
  });
});

describe('ingestDocs', () => {
  let root: string;
  const logs: string[] = [];
  const warnings: string[] = [];
  const run = (env: NodeJS.ProcessEnv) =>
    ingestDocs({ root, env, log: (m) => logs.push(m), warn: (m) => warnings.push(m) });

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'ingest-'));
    logs.length = 0;
    warnings.length = 0;
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('copies .md files into the output folder', () => {
    fs.mkdirSync(path.join(root, 'specs/sub'), { recursive: true });
    fs.writeFileSync(path.join(root, 'specs/login.md'), '# Login\n');
    fs.writeFileSync(path.join(root, 'specs/sub/pay.md'), '# Pay\n');
    fs.writeFileSync(path.join(root, 'specs/ignored.txt'), 'x');
    assert.equal(run({ FUNCTIONAL_DOCS_DIR: 'specs' }), 0);
    assert.equal(fs.readFileSync(path.join(root, OUTPUT_DIR, 'login.md'), 'utf8'), '# Login\n');
    assert.ok(fs.existsSync(path.join(root, OUTPUT_DIR, 'sub/pay.md')));
    assert.ok(!fs.existsSync(path.join(root, OUTPUT_DIR, 'ignored.md')));
  });

  it('converts .pdf through the injected converter and hints when markitdown is missing', () => {
    fs.mkdirSync(path.join(root, 'specs'));
    fs.writeFileSync(path.join(root, 'specs/a.pdf'), 'pdf');
    ingestDocs({ root, env: { FUNCTIONAL_DOCS_DIR: 'specs' }, convert: () => '# A\n', log() {} });
    assert.equal(fs.readFileSync(path.join(root, OUTPUT_DIR, 'a.md'), 'utf8'), '# A\n');

    ingestDocs({
      root,
      env: { FUNCTIONAL_DOCS_DIR: 'specs' },
      convert: () => {
        throw Object.assign(new Error('x'), { code: 'ENOENT' });
      },
      log() {},
      warn: (m) => warnings.push(m),
    });
    assert.match(warnings[0] ?? '', /pip install 'markitdown\[all\]'/);
  });

  it('fails with a helpful message when FUNCTIONAL_DOCS_DIR is unset or wrong', () => {
    assert.equal(run({}), 1);
    assert.match(warnings[0] ?? '', /FUNCTIONAL_DOCS_DIR is not set.*\.env/);
    assert.equal(run({ FUNCTIONAL_DOCS_DIR: 'missing' }), 1);
    assert.match(warnings[1] ?? '', /does not point to a folder/);
    assert.equal(run({ FUNCTIONAL_DOCS_DIR: '', LANG: 'it_IT.UTF-8' }), 1);
    assert.match(warnings[2] ?? '', /non è impostata/);
  });

  it('warns about PII in the ingested text, localized, without echoing the value', () => {
    fs.mkdirSync(path.join(root, 'specs'));
    fs.writeFileSync(path.join(root, 'specs/c.md'), 'Contact: jane.doe@example.com\n');
    assert.equal(run({ FUNCTIONAL_DOCS_DIR: 'specs', DOCS_INGEST_LANG: 'it' }), 0);
    assert.match(warnings[0] ?? '', /Avviso PII.*indirizzo email.*riga 1/);
    assert.ok(!warnings.join('\n').includes('jane.doe'));
  });
});
