import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { evaluate, isGraphifyQuery } from '../../.claude/scripts/graphify-gate.mjs';

const hookScript = path.resolve('.claude/scripts/enforce-graphify-first.mjs');
let dir;
let file;
let graphifyDir;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'graphify-gate-'));
  file = path.join(dir, 'state.json');
  graphifyDir = path.join(dir, '.graphify');
  fs.mkdirSync(graphifyDir);
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const call = (tool_name, tool_input = {}, session_id = 's1') => ({
  tool_name,
  tool_input,
  session_id,
});

describe('evaluate', () => {
  it('allows research with a seeding message when .graphify/ does not exist yet', () => {
    const missing = path.join(dir, 'absent');
    const result = evaluate(call('WebSearch'), file, missing);
    assert.equal(result.code, 0);
    assert.match(result.message, /uv tool install graphifyy && graphify extract \./);
  });

  it('blocks web research and browser navigation before Graphify is queried', () => {
    for (const tool of ['WebSearch', 'WebFetch', 'mcp__playwright__browser_navigate']) {
      const result = evaluate(call(tool), file, graphifyDir);
      assert.equal(result.code, 2, tool);
      assert.match(result.message, /Constitution violation.*Graphify/);
    }
  });

  it('unlocks after reading the Graphify directory and records a timestamp', () => {
    assert.equal(
      evaluate(call('Read', { file_path: '/repo/.graphify/manifest.json' }), file, graphifyDir)
        .code,
      0
    );
    assert.equal(evaluate(call('WebFetch'), file, graphifyDir).code, 0);
    const { sessions } = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.ok(!Number.isNaN(Date.parse(sessions.s1)));
  });

  it('unlocks after reading graphify-out/ or running the graphify CLI', () => {
    evaluate(
      call('Read', { file_path: '/repo/graphify-out/GRAPH_REPORT.md' }, 'r'),
      file,
      graphifyDir
    );
    assert.equal(evaluate(call('WebSearch', {}, 'r'), file, graphifyDir).code, 0);
    for (const [sid, command] of [
      ['q', 'graphify query "login flow"'],
      ['p', 'graphify path LoginPage ExamplePage'],
      ['e', 'cd . && graphify explain LoginPage'],
    ]) {
      assert.equal(evaluate(call('WebFetch', {}, sid), file, graphifyDir).code, 2, sid);
      evaluate(call('Bash', { command }, sid), file, graphifyDir);
      assert.equal(evaluate(call('WebFetch', {}, sid), file, graphifyDir).code, 0, sid);
    }
  });

  it('does not unlock on other graphify commands', () => {
    evaluate(call('Bash', { command: 'graphify extract .' }, 'x'), file, graphifyDir);
    assert.equal(evaluate(call('WebFetch', {}, 'x'), file, graphifyDir).code, 2);
  });

  it('unlocks after searching the Graphify directory', () => {
    evaluate(call('Grep', { pattern: 'LoginPage', path: '.graphify' }), file, graphifyDir);
    assert.equal(evaluate(call('mcp__playwright__browser_navigate'), file, graphifyDir).code, 0);
  });

  it('keeps sessions independent', () => {
    evaluate(call('Glob', { pattern: '**/*.md', path: '.graphify' }, 'a'), file, graphifyDir);
    assert.equal(evaluate(call('WebSearch', {}, 'a'), file, graphifyDir).code, 0);
    assert.equal(evaluate(call('WebSearch', {}, 'b'), file, graphifyDir).code, 2);
  });

  it('never blocks other tools', () => {
    assert.equal(evaluate(call('Read', { file_path: 'x' }), file, graphifyDir).code, 0);
    assert.equal(evaluate(call('Bash', { command: 'npm test' }), file, graphifyDir).code, 0);
  });
});

describe('isGraphifyQuery', () => {
  it('matches only paths inside the .graphify directory', () => {
    assert.ok(isGraphifyQuery('Bash', { command: 'cat .graphify/manifest.json' }));
    assert.ok(isGraphifyQuery('Grep', { pattern: 'x', path: 'graphify-out' }));
    assert.ok(!isGraphifyQuery('Read', { file_path: '/repo/src/graphify-out-notes.md' }));
    assert.ok(isGraphifyQuery('Grep', { pattern: 'x', glob: '.graphify/**' }));
    assert.ok(!isGraphifyQuery('Read', { file_path: '/repo/src/graphify-notes.md' }));
    assert.ok(!isGraphifyQuery('Bash', { command: 'echo my.graphify-copy' }));
    assert.ok(!isGraphifyQuery('Grep', { pattern: '.graphify' }));
    assert.ok(!isGraphifyQuery('Write', { file_path: '.graphify/x.json' }));
  });
});

describe('enforce-graphify-first hook process', () => {
  it('exits 2 with the message on stderr, then 0 once unlocked', () => {
    const run = (payload) =>
      spawnSync(process.execPath, [hookScript], {
        cwd: dir,
        input: JSON.stringify(payload),
        encoding: 'utf8',
        env: { ...process.env, TMPDIR: dir, TMP: dir, TEMP: dir },
      });
    const sid = `test-${process.pid}`;
    const blocked = run(call('WebSearch', {}, sid));
    assert.equal(blocked.status, 2);
    assert.match(blocked.stderr, /Graphify/);
    assert.equal(run(call('Read', { file_path: '.graphify/manifest.json' }, sid)).status, 0);
    assert.equal(run(call('WebSearch', {}, sid)).status, 0);
  });
});
