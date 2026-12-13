# Guida all'installazione (Italiano)

🇬🇧 [English](SETUP.en.md) · [Torna al README](../../README.it.md)

Scegli **un solo** playbook e seguilo dall'alto in basso. Ogni comando va incollato così com'è.

|                       | Playbook A                                | Playbook B                                           |
| --------------------- | ----------------------------------------- | ---------------------------------------------------- |
| Sei…                  | all'inizio di un nuovo repository di test | con un repository Playwright esistente o un monolite |
| Tempo                 | ~10 minuti                                | ~20 minuti                                           |
| I tuoi test esistenti | nessuno                                   | restano intatti                                      |

Prerequisiti: Node.js 20+, npm, git e un assistente AI (GitHub Copilot, Claude Code o Codex).
Opzionale: [`uv`](https://docs.astral.sh/uv/) per gli strumenti locali del passo A3.

---

## Playbook A — Nuovo repository di test da zero (5 passi)

### A1. Clona ed entra nella cartella

```sh
git clone https://github.com/acahet/playwright-boilerplate.git my-qa-repo && cd my-qa-repo && rm -rf .git && git init
```

Ora hai il boilerplate con una cronologia git nuova e vuota.

### A2. Installa le dipendenze e crea `.env`

```sh
npm ci && cp .env.example .env
```

Atteso: `npm ci` termina senza errori. Il `.env` predefinito usa l'app demo inclusa, quindi per ora
non serve modificarlo.

### A3. Strumenti locali opzionali

```sh
uv tool install graphifyy && uv tool install "markitdown[all]"
```

`graphify` costruisce il grafo di conoscenza che gli agenti interrogano (`graphify extract .`);
`markitdown` converte specifiche Word/PDF in Markdown. Salta il passo se non hai `uv`: tutto
funziona comunque (gli agenti usano l'indice `.graphify/manifest.json` e `Glob`/`Grep`).

### A4. Esegui il bootstrap con il tuo assistente AI

Apri la cartella `my-qa-repo` in Copilot, Claude Code o Codex e incolla:

```text
Esegui la skill bootstrap-repo (/bootstrap-repo in Claude Code e Copilot, $bootstrap-repo in Codex).
È un boilerplate standalone appena clonato. Fammi una domanda alla volta, in questo ordine:
1. quali assistenti AI tenere (claude, copilot, codex o un sottoinsieme);
2. quali browser ed emulazione mobile tenere (chromium, firefox, webkit, all-desktop, pixel-7, iphone-15);
3. page object UI oppure solo API;
4. accessibilità con axe-core (WCAG 2.1 AA) — se sì, esegui setup-a11y;
5. scansione ZAP passiva — se sì, esegui setup-zap-passive;
6. se tenere la knowledge graph graphify-out/.
Mostrami il comando esatto `npm run setup:cleanup -- ...` con --dry-run e attendi la mia approvazione.
Poi eseguilo davvero, lancia `npm run ai:skills:sync`, `npm run format` e `npm run verify:agent`,
e riassumi cosa è stato tenuto e rimosso.
```

Al termine, assistenti, browser e funzionalità inutilizzati e le skill una tantum (`bootstrap-repo`,
`setup-a11y`, `setup-zap-passive`) vengono eliminati, e le scelte sono salvate in
`config/project-profile.json`. Se l'assistente segnala un browser mancante, esegui
`npx playwright install <engine>`.

### A5. Verifica

```sh
npm run verify:agent && npx playwright test
```

Atteso: tutti i controlli (browser, linee guida, type check, lint, formato, unit test, test
modificati) terminano con codice 0 e Playwright segnala tutti i test superati. Poi fai il commit:

```sh
git add -A && git commit -m "chore: bootstrap from playwright-boilerplate"
```

---

## Playbook B — Repository Playwright esistente o monolite (6 passi)

### B1. Prima la sicurezza

Dalla radice del **tuo** repository, con working tree pulito:

```sh
git status --short && git checkout -b chore/add-ai-qa-harness
```

`git status --short` non deve stampare nulla. Tutto quanto segue si annulla con
`git checkout - && git branch -D chore/add-ai-qa-harness`.

### B2. Copia i file dell'harness

Clona il boilerplate accanto al tuo repository, poi copia **solo** questi percorsi. In un monolite
entra prima in `e2e/` per `scripts/`, `config/` e i file di package; la configurazione AI resta
nella radice del repository (vedi la tabella delle topologie nel [README](../../README.md#topologies)).

```sh
BP=../playwright-boilerplate
git clone https://github.com/acahet/playwright-boilerplate.git "$BP"
mkdir -p docs scripts
cp -r "$BP/.agents" "$BP/.claude" .
cp -r "$BP/docs/ai" docs/
cp -r "$BP/scripts/harness" scripts/
cp "$BP/scripts/sync-ai-skills.mjs" "$BP/scripts/check-ai-skills.mjs" "$BP/scripts/check-browser-install.mjs" scripts/
cp "$BP/scripts/ai-agents.mjs" "$BP/scripts/check-guidelines.mjs" "$BP/scripts/guideline-rules.mjs" scripts/
cp -r "$BP/config" . && cp "$BP/AGENTS.md" "$BP/CLAUDE.md" .
```

> ⚠️ **NON sovrascrivere** `src/`, `tests/`, `package.json`, `playwright.config.*` né `.env`.
> I comandi sopra non li toccano. Non copiare quei file dal boilerplate.

Gli script `npm run` (`ai:skills:sync`, `ai:skills:check`, `setup:cleanup`, `browser:check`,
`guidelines:check`, `verify:agent`) sono nel `package.json` del boilerplate: aggiungi a mano a
**tuo** `package.json` quelli che vuoi, puntando ai file copiati.

### B3. Collega specifiche esterne e frontend (opzionale)

Aggiungi al tuo `.env` (i percorsi relativi partono dalla radice del repository Playwright):

```sh
FUNCTIONAL_DOCS_DIR=../functional-docs
DOMAIN_REPOS=frontend=../my-frontend
```

`FUNCTIONAL_DOCS_DIR` punta a specifiche o criteri di accettazione; `DOMAIN_REPOS` accetta coppie
`<dominio>=<percorso/relativo>` separate da virgola per il codice dell'applicazione. La skill
`discover-test-scenarios` legge entrambe. Converti prima i file Word/PDF con
`markitdown spec.docx > spec.md` (installato in A3).

> Questo repository non ha uno script `docs:ingest` né una variabile `FRONTEND_REPO_DIR`: usa le
> due variabili sopra.

### B4. Incolla il prompt di adattamento e potatura

```text
Esegui la skill bootstrap-repo (/bootstrap-repo in Claude Code e Copilot, $bootstrap-repo in Codex).
È un repository Playwright ESISTENTE (o un monolite: Playwright in e2e/ e configurazione AI nella
radice). Non riscrivere i miei test, src/, gli script di package.json né playwright.config.* oltre
lo stretto necessario. Mappa la skill sui miei percorsi reali (testDir, il file che chiama
mergeTests/test.extend). Fammi una domanda alla volta su assistenti, browser/mobile, UI o solo API,
accessibilità (WCAG 2.1 AA) e ZAP passivo, esegui setup-a11y / setup-zap-passive per ciò che
accetto, mostrami `npm run setup:cleanup -- ... --dry-run` e attendi l'approvazione, poi eseguilo
così file inutilizzati e skill di setup vengono eliminati. Concludi con `npm run ai:skills:sync`.
```

### B5. Verifica zero regressioni

```sh
npm run verify:agent && npx playwright test
```

Sostituisci `npx playwright test` con il tuo comando abituale se diverso. Atteso: i controlli
passano e passano **gli stessi test di prima** su `main`. Se un test esistente fallisce, usa
`git stash` o resetta il branch e confronta prima di cambiare qualsiasi cosa.

### B6. Commit e revisione

```sh
git add -A && git commit -m "chore: add AI QA harness" && git diff --stat main...HEAD
```

Il diff deve mostrare solo file dell'harness, mai i tuoi spec esistenti.

---

## E se qualcosa va storto?

| Sintomo                                           | Soluzione                                                                                                                              |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `browser:check` segnala un browser mancante       | Esegui il comando esatto che stampa, es. `npx playwright install chromium`.                                                            |
| `graphify: command not found`                     | Innocuo: gli agenti usano `.graphify/manifest.json` e `Glob`/`Grep`. Installa dopo: `uv tool install graphifyy && graphify extract .`. |
| `ai:skills:check` fallisce dopo modifiche manuali | Non modificare i file generati. Modifica `.agents/skills/<nome>/SKILL.md`, poi `npm run ai:skills:sync`.                               |
| Hai tenuto moduli che non usi                     | Riesegui la potatura, es. `npm run setup:cleanup -- --no-zap --no-a11y --dry-run`, poi senza `--dry-run`. È idempotente.               |
