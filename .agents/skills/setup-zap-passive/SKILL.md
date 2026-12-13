---
name: setup-zap-passive
description: Opt-in bootstrap for OWASP ZAP passive security checks in this repository — pins the ZAP version, Docker image and passive rule levels in config/zap, routes Playwright through an optional ZAP proxy, adds a version-checking passive-alert gate script with unit tests, and optionally a GitHub Actions workflow. Use when the user asks to set up ZAP, passive security tests, or DAST proxy scanning.
---

# Set up ZAP passive scanning

Opt-in. Normally started by `bootstrap-repo`, which deletes this skill afterwards; in a monorepo, apply every path below inside `e2e/`. `scripts/harness/cleanup-bootstrap.mjs --no-zap` removes everything this skill creates. Passive scanning only observes traffic the smoke suite already produces; it sends no attack requests. Run it only against environments the team owns.

## 1. Pinned config (identical locally and in CI)

`config/zap/zap.config.json`:

```json
{
  "zapVersion": "2.16.1",
  "dockerImage": "ghcr.io/zaproxy/zaproxy:2.16.1",
  "failOnRisk": "Medium"
}
```

`config/zap/passive-rules.tsv` (tab-separated: rule id, `IGNORE|WARN|FAIL`, name). Pin the rules explicitly; a rule not listed falls back to `failOnRisk`:

```
10010	FAIL	Cookie No HttpOnly Flag
10011	FAIL	Cookie Without Secure Flag
10020	FAIL	Anti-clickjacking Header
10021	FAIL	X-Content-Type-Options Header Missing
10035	WARN	Strict-Transport-Security Header
10038	WARN	Content Security Policy (CSP) Header Not Set
10054	WARN	Cookie without SameSite Attribute
10096	IGNORE	Timestamp Disclosure
```

Changing either file is a reviewed PR; never per developer.

## 2. Optional proxy routing

In `playwright.config.ts`, inside `use`:

```ts
proxy: process.env.ZAP_PROXY_URL ? { server: process.env.ZAP_PROXY_URL } : undefined,
ignoreHTTPSErrors: Boolean(process.env.ZAP_PROXY_URL),
```

Without `ZAP_PROXY_URL` behaviour is unchanged.

## 3. `scripts/security/zap-passive-check.mjs`

ESM, no dependencies, exports its pure functions for tests. It aborts at once when the running ZAP version differs from `zapVersion`, then evaluates alerts against the rules and writes `zap-report.json`.

```js
// Gates a Playwright smoke run proxied through ZAP: aborts on a ZAP version different from
// config/zap/zap.config.json, then applies config/zap/passive-rules.tsv to ZAP's alerts.
//   ZAP_API_URL (default http://127.0.0.1:8080), ZAP_API_KEY (optional)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RISKS = ['Informational', 'Low', 'Medium', 'High'];
const LEVELS = ['IGNORE', 'WARN', 'FAIL'];

export function parseRules(tsv) {
  const rules = new Map();
  for (const line of tsv.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [id, level] = line.split('\t');
    if (!id || !LEVELS.includes(level)) throw new Error(`Invalid rule line: "${line}"`);
    rules.set(id.trim(), level);
  }
  return rules;
}

export function checkVersion(running, pinned) {
  return running === pinned
    ? null
    : `ZAP ${running} is running but config/zap/zap.config.json pins ${pinned}. ` +
        `Run ghcr.io/zaproxy/zaproxy:${pinned} instead.`;
}

export function evaluateAlerts(alerts, rules, failOnRisk) {
  const threshold = RISKS.indexOf(failOnRisk);
  if (threshold < 0) throw new Error(`Unknown failOnRisk "${failOnRisk}"`);
  const failures = [];
  const warnings = [];
  for (const alert of alerts) {
    const level =
      rules.get(String(alert.pluginId)) ??
      (RISKS.indexOf(alert.risk) >= threshold ? 'FAIL' : 'WARN');
    if (level === 'IGNORE') continue;
    (level === 'FAIL' ? failures : warnings).push(
      `${alert.alert} (${alert.pluginId}) ${alert.url}`
    );
  }
  return { failures, warnings };
}

async function zapGet(base, path, key) {
  const url = new URL(path, base);
  if (key) url.searchParams.set('apikey', key);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`ZAP ${path} returned ${response.status}`);
  return response.json();
}

async function main() {
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
  const config = JSON.parse(read('config/zap/zap.config.json'));
  const rules = parseRules(read('config/zap/passive-rules.tsv'));
  const base = process.env.ZAP_API_URL ?? 'http://127.0.0.1:8080';
  const key = process.env.ZAP_API_KEY;

  const { version } = await zapGet(base, '/JSON/core/view/version/', key);
  const mismatch = checkVersion(version, config.zapVersion);
  if (mismatch) {
    console.error(`zap-passive-check: ${mismatch}`);
    process.exit(1);
  }

  const { alerts } = await zapGet(base, '/JSON/core/view/alerts/', key);
  writeFileSync('zap-report.json', JSON.stringify(alerts, null, 2));
  const { failures, warnings } = evaluateAlerts(alerts, rules, config.failOnRisk);
  for (const warning of warnings) console.warn(`zap-passive-check: WARN ${warning}`);
  for (const failure of failures) console.error(`zap-passive-check: FAIL ${failure}`);
  if (failures.length > 0) process.exit(1);
  console.log(`zap-passive-check: ZAP ${version}, ${alerts.length} alerts, none failing.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
```

Add `"zap:check": "node scripts/security/zap-passive-check.mjs"` to `package.json`.

Unit tests in `unit-tests/zap/zap-passive-check.test.mjs` (node:test, like `unit-tests/playwright-image/`) cover: `parseRules` parses ids/levels and rejects a bad level; `checkVersion` returns null on match and a message naming both versions on mismatch; `evaluateAlerts` honours `IGNORE`/`WARN`/`FAIL`, and applies `failOnRisk` to unlisted rules (Medium fails, Low warns).

## 4. Mandatory checkpoints (use ask_user; wait for each answer)

**Ask 1 — local PC and version.** Ask whether OWASP ZAP (or Docker) is installed locally and whether the pinned `zapVersion` and `passive-rules.tsv` are the ones to enforce. Apply any changes to the config files first.

- If they have it and want to test now: start ZAP daemon on 8080 at the pinned version (for Docker: `docker run -d --rm -p 8080:8080 ghcr.io/zaproxy/zaproxy:<zapVersion> zap.sh -daemon -host 0.0.0.0 -port 8080 -config api.disablekey=true`), confirm the version, then run `ZAP_PROXY_URL=http://127.0.0.1:8080 npm run test:smoke` followed by `node scripts/security/zap-passive-check.mjs`.
- Otherwise print the exact pinned install/Docker command above and skip local execution.

**Ask 2 — GitHub Actions.** Ask whether to create a workflow. Only if yes, create `.github/workflows/zap-passive.yml` that: reads `dockerImage` from `config/zap/zap.config.json` (no second copy of the tag), starts that image as a daemon service, runs `npm run test:smoke` with `ZAP_PROXY_URL` pointing at it, runs `node scripts/security/zap-passive-check.mjs`, and uploads `zap-report.json` with `actions/upload-artifact` (`if: always()`). Match the Node setup, Playwright container and pinned action versions already used in `.github/workflows/ci.yml`, and run `npm run playwright:image:check` afterwards.

## 5. Verify

`npm run ai:skills:sync && npm run format && npm run verify:agent`.
