# Guida all'installazione (Italiano)

🇬🇧 [English](SETUP.en.md) · [Torna al README](../../README.it.md)

Scegli **un solo** playbook (il C arriva dopo, a bootstrap concluso) e seguilo dall'inizio alla fine. Ogni comando va copiato e incollato così com'è.

|                | Playbook A                       | Playbook B                                     |
| -------------- | -------------------------------- | ---------------------------------------------- |
| Scenario       | Nuovo repository di test da zero | Repository Playwright già esistente o monolite |
| Tempo stimato  | ~10 minuti                       | ~20 minuti                                     |
| Test esistenti | Nessuno                          | Restano intatti                                |

Prerequisiti: Node.js 22.x (da 22.18) o 24+, npm, git e un assistente AI (GitHub Copilot, Claude Code o Codex).
Opzionale: [`uv`](https://docs.astral.sh/uv/) per gli strumenti locali del passaggio A3.

---

## Playbook A — Nuovo repository di test da zero (5 passaggi)

### A1. Clona il repository ed entra nella cartella

```sh
git clone https://github.com/acahet/playwright-boilerplate.git my-qa-repo && cd my-qa-repo && rm -rf .git && git init
```

Ora hai il boilerplate pronto con una cronologia git nuova e pulita.

### A2. Installa le dipendenze e crea il file `.env`

```sh
npm ci && cp .env.example .env
```

Risultato atteso: `npm ci` termina senza errori. Il file `.env` predefinito punta all'app demo inclusa, quindi per ora non serve modificarlo.

### A3. Installa gli strumenti locali opzionali

```sh
uv tool install graphifyy && uv tool install "markitdown[all]"
```

`graphify` genera il knowledge graph interrogato dagli agenti (`graphify extract .`), mentre `markitdown` converte le specifiche da Word/PDF in Markdown. Puoi saltare questo passaggio se non usi `uv`: tutto funziona comunque tramite l'indice `.graphify/manifest.json` e i comandi `Glob`/`Grep`.

### A4. Avvia la configurazione guidata con l'assistente AI

Apri la cartella `my-qa-repo` in Copilot, Claude Code o Codex e incolla questo prompt:

```text
Esegui la skill bootstrap-repo (/bootstrap-repo in Claude Code e Copilot, $bootstrap-repo in Codex).
Questo è un boilerplate standalone appena clonato. Fammi una domanda alla volta, in questo ordine:
1. quali assistenti AI mantenere (claude, copilot, codex o un sottoinsieme);
2. quali browser ed emulazioni mobile mantenere (chromium, firefox, webkit, all-desktop, pixel-7, iphone-15);
3. quali Testing Layers mantenere (mostrami prima l'intera checklist):
   - ui — test end-to-end UI nel browser (src/pages/, POM, pom-reviewer)
   - api — test funzionali HTTP/REST diretti (APIRequestContext, src/models/)
   - contract — verifiche di contract consumer e drift dei mock (Zod .passthrough() + fulfillWithContract)
   - a11y — accessibilità WCAG 2.1 AA (axe-core; richiede ui) — se mantenuto, esegui setup-a11y
   - mobile — emulazione viewport mobile (Pixel 7, iPhone 15; richiede ui)
   - zap-passive — scansione ZAP passiva sicura per la CI — se mantenuta, esegui setup-zap-passive
   - zap-active — scansione ZAP attiva solo su staging + controlli IDOR multi-ruolo;
4. se mantenere il knowledge graph in graphify-out/.
Mostrami il comando esatto `npm run setup:cleanup -- ...` con --dry-run e attendi la mia conferma.
Dopodiché eseguilo effettivamente, lancia `npm run ai:skills:sync`, `npm run format` e `npm run verify:agent`,
infine riassumi cosa è stato mantenuto e cosa è stato rimosso.
```

Preset concreti di `--layers` da cui l'assistente costruirà il comando:

```sh
npm run setup:cleanup -- --layers=ui,api,contract,a11y                # web app full-stack
npm run setup:cleanup -- --layers=api,contract                        # solo API, nessun browser (ex --api-only)
npm run setup:cleanup -- --layers=ui,api,contract,a11y,zap-passive    # più scansione di sicurezza passiva in CI
```

`--api-only` resta valido come alias di `--layers=api,contract`. `a11y` e `mobile` richiedono `ui`.

Al termine, gli assistenti, i browser e le funzionalità non selezionate — insieme alle skill di configurazione iniziale (`bootstrap-repo`, `setup-a11y`, `setup-zap-passive`) — vengono rimossi, e le tue preferenze vengono salvate in `config/project-profile.json`. Se l'assistente segnala che manca un browser, installalo con `npx playwright install <engine>`.

### A5. Verifica l'installazione

```sh
npm run verify:agent && npx playwright test
```

Risultato atteso: tutti i controlli (browser, linee guida, type check, lint, formattazione, unit test e test modificati) terminano con codice `0` e Playwright supera tutti i test. A questo punto esegui il primo commit:

```sh
git add -A && git commit -m "chore: bootstrap from playwright-boilerplate"
```

---

## Playbook B — Repository Playwright esistente o monolite (6 passaggi)

### B1. Metti al sicuro il repository

Dalla radice del **tuo** repository, assicurati che il working tree sia pulito e crea un nuovo branch:

```sh
git status --short && git checkout -b chore/add-ai-qa-harness
```

`git status --short` non deve restituire alcun output. Se necessario, potrai annullare tutte le modifiche seguenti con `git checkout - && git branch -D chore/add-ai-qa-harness`.

### B2. Copia i file dell'harness

Clona il boilerplate in una cartella affiancata al tuo repository, poi copia **solo** i percorsi indicati di seguito. Se lavori su un monolite, spostati prima in `e2e/` per copiare `scripts/`, `config/` e aggiornare il `package.json`; la configurazione AI va invece mantenuta nella radice del repository (consulta la [tabella delle topologie](SETUP.en.md#topologies)).

```sh
BP=../playwright-boilerplate
git clone https://github.com/acahet/playwright-boilerplate.git "$BP"
mkdir -p docs scripts
cp -r "$BP/.agents" "$BP/.claude" .
cp -r "$BP/docs/ai" docs/
cp -r "$BP/scripts/harness" scripts/
cp "$BP/scripts/sync-ai-skills.ts" "$BP/scripts/check-ai-skills.ts" "$BP/scripts/check-browser-install.ts" scripts/
cp "$BP/scripts/ai-agents.ts" "$BP/scripts/json.ts" "$BP/scripts/check-guidelines.mjs" "$BP/scripts/guideline-rules.mjs" scripts/
cp -r "$BP/config" . && cp "$BP/AGENTS.md" "$BP/CLAUDE.md" .
```

> ⚠️ **NON sovrascrivere** `src/`, `tests/`, `package.json`, `playwright.config.*` né `.env`.
> I comandi qui sopra non toccano questi file: evita di copiarli dal boilerplate.

Gli script `npm run` (`ai:skills:sync`, `ai:skills:check`, `setup:cleanup`, `layer:add`, `browser:check`, `guidelines:check`, `verify:agent`) sono definiti nel `package.json` del boilerplate: copia manualmente nel **tuo** `package.json` quelli che ti servono, assicurandoti che puntino ai file appena importati.

Gli script usano TypeScript nativo. Aggiungi `"#scripts/*": "./scripts/*"` al campo `imports` del `package.json` che contiene `scripts/`. Se il progetto usa CommonJS, configura gli script come moduli ESM inserendo `{"type":"module","imports":{"#scripts/*":"./*"}}` in `scripts/package.json`.

### B3. Collega specifiche esterne e repository frontend (opzionale)

Aggiungi queste variabili al tuo file `.env` (i percorsi relativi sono risolti a partire dalla radice del repository Playwright):

```sh
FUNCTIONAL_DOCS_DIR=../functional-docs
DOMAIN_REPOS=frontend=../my-frontend
```

`FUNCTIONAL_DOCS_DIR` indica la cartella con le specifiche funzionali o i criteri di accettazione; `DOMAIN_REPOS` accetta coppie `<dominio>=<percorso/relativo>` separate da virgola per puntare al codice dell'applicazione. La skill `discover-test-scenarios` utilizza entrambe le sorgenti. Ricorda di convertire prima eventuali file Word o PDF con `markitdown spec.docx > spec.md` (installato al passaggio A3).

> Questo repository non usa uno script `docs:ingest` né una variabile `FRONTEND_REPO_DIR`: fai riferimento esclusivamente alle due variabili indicate sopra.

### B4. Avvia l'adattamento e la pulizia con l'assistente AI

Incolla questo prompt nel tuo assistente AI:

```text
Esegui la skill bootstrap-repo (/bootstrap-repo in Claude Code e Copilot, $bootstrap-repo in Codex).
Questo è un repository Playwright ESISTENTE (oppure un monolite, con Playwright in e2e/ e la configurazione AI nella radice). Non riscrivere i miei test, src/, gli script di package.json né playwright.config.* oltre lo stretto necessario. Adatta la configurazione ai miei percorsi reali (testDir e il file che invoca mergeTests o test.extend). Fammi una domanda alla volta su assistenti AI, browser/emulazioni mobile, la checklist dei Testing Layers (ui, api, contract, a11y, mobile, zap-passive, zap-active); esegui setup-a11y e setup-zap-passive in base alle mie risposte; mostrami `npm run setup:cleanup -- ... --dry-run` e attendi la mia conferma prima di eseguirlo per rimuovere i file inutilizzati e le skill di setup. Concludi lanciando `npm run ai:skills:sync`.
```

### B5. Verifica l'assenza di regressioni

```sh
npm run verify:agent && npx playwright test
```

Sostituisci `npx playwright test` con il tuo comando abituale se diverso. Risultato atteso: tutti i controlli vanno a buon fine e vengono superati **gli stessi test già verdi** su `main`. Se un test esistente dovesse fallire, usa `git stash` o reimposta il branch per confrontare il comportamento prima di modificare il codice.

### B6. Esegui il commit e controlla le modifiche

```sh
git add -A && git commit -m "chore: add AI QA harness" && git diff --stat main...HEAD
```

L'output di `git diff` deve elencare esclusivamente i file dell'harness, senza alcuna modifica ai tuoi file di test esistenti.

---

## Playbook C — Far crescere la suite nel tempo (parti solo con `ui`, aggiungi i layer dopo)

Per un progetto che oggi fa un bootstrap minimale e adotta altri layer di test più avanti. I layer che
non hai tenuto (`api`, `contract`, `a11y`, `mobile`, `zap-passive`, `zap-active`) si possono ripristinare
in qualsiasi momento: `setup:cleanup` registra in `config/project-profile.json` i layer attivi,
`boilerplateRepo` e `boilerplateVersion`, e non elimina mai `scripts/harness/add-layer.mjs` né la skill
`add-layer`. I tuoi `src/`, i test e `playwright.config.*` non vengono mai sovrascritti.

### C1. Primo giorno: bootstrap con il solo `ui`

Esegui A1–A3, poi incolla nel tuo assistente AI:

```text
Esegui la skill bootstrap-repo. Tieni solo il Testing Layer ui, chromium come unico browser e gli
assistenti AI che ti indico. Mostrami il comando `npm run setup:cleanup -- ... --dry-run` e attendi la
mia approvazione, poi eseguilo, lancia `npm run ai:skills:sync`, `npm run format` e `npm run verify:agent`.
```

Il comando eseguito equivale a:

```sh
npm run setup:cleanup -- --layers=ui --browsers=chromium
```

Fai il commit. `config/project-profile.json` contiene ora `"layers": ["ui"]`.

### C2. Mesi dopo: aggiungi i layer

Assicurati che l'albero di lavoro sia pulito, poi incolla:

```text
Siamo partiti solo con la UI. Esegui la skill add-layer ($add-layer in Codex, /add-layer in Claude Code
e Copilot) per aggiungere i test di accessibilità e di contratto. Mostra l'anteprima con --dry-run,
attendi la mia approvazione, ripristina i layer senza sovrascrivere i miei test o la mia
configurazione, esegui la skill di setup che serve a ogni layer, poi lancia `npm run verify:agent`.
```

L'assistente esegue l'equivalente di:

```sh
git status --short && git checkout -b chore/add-a11y-contract-layers
npm run layer:add -- --layers=a11y,contract --dry-run
npm run layer:add -- --layers=a11y,contract
```

Risultato atteso: l'output elenca `added <file>` per ogni file ripristinato, `kept existing <file>` per
ciò che hai già, e termina con il cablaggio ancora da fare. Vengono copiati solo i file mancanti nel tuo
repository, dal boilerplate al tag `playwright-boilerplate-v<boilerplateVersion>` (modificabile con
`--ref`). `a11y` e `mobile` richiedono `ui`; `ui` viene aggiunto automaticamente se non è attivo.

Il boilerplate viene letto da `--source <percorso-o-url>`, altrimenti da `BOILERPLATE_SOURCE` in `.env`,
altrimenti da `boilerplateRepo` nel profilo. Per un checkout locale:

```sh
npm run layer:add -- --layers=a11y,contract --source ../playwright-boilerplate
```

### C3. Collega i nuovi layer

Il layer `a11y` ripristina la skill `setup-a11y`: eseguila così la fixture axe e la suite `@a11y`
vengono aggiunte al tuo `lib/fixtures/base.ts` e alla configurazione esistenti, senza sostituirli:

```text
Esegui la skill setup-a11y per questo repository. Mantieni le mie fixture e i miei spec, aggiungi solo
il collegamento ad axe. Poi lancia `npm run format` e `npm run verify:agent`.
```

`zap-passive` e `zap-active` ripristinano `setup-zap-passive` allo stesso modo. `contract` non ha una
skill di setup: importa `fulfillWithContract` negli spec che mockano le rotte.

### C4. Verifica e commit

```sh
npm install && npm run ai:skills:sync && npm run format && npm run verify:agent
git add -A && git commit -m "chore: add a11y and contract layers"
```

`npm run layer:add` ha già eseguito `ai:skills:sync`; rilancialo solo dopo aver modificato una skill.
`config/project-profile.json` contiene ora `"layers": ["ui", "a11y", "contract"]`.

---

## Playbook D — Passare a una release più recente del boilerplate

Per un progetto creato da questo boilerplate che vuole una release più recente. L'aggiornamento
applica solo le modifiche del boilerplate tra la release registrata in
`config/project-profile.json` (`boilerplateVersion`) e quella di destinazione, con un merge a tre
vie: le tue modifiche restano, e le righe cambiate da entrambe le parti diventano marcatori di
conflitto. I layer e gli assistenti che il progetto ha rimosso restano fuori, compresi i nuovi file al
loro interno. `CHANGELOG.md`, il profilo e gli entry point generati delle skill non vengono mai
modificati, e `package.json` mantiene la versione del progetto.

### D1. Anteprima

```sh
git status --short && git checkout -b chore/boilerplate-update
npm run boilerplate:update -- --dry-run
```

Risultato atteso: `Boilerplate <from> -> <to>`, poi una riga `apply` per ogni file e una riga
`skip` per ogni file rimosso dal progetto. Aggiungi `--to <versione>` per una release diversa
dalla più recente, e `--source <percorso-o-url>` per leggere un clone locale (predefinito:
`BOILERPLATE_SOURCE`, poi `boilerplateRepo`).

**Progetto creato prima che esistesse `boilerplate:update`?** Esegui il comando una volta dalla
release di destinazione, poi elimina la copia (Node 22.18 o successivo):

```sh
git fetch https://github.com/acahet/playwright-boilerplate.git tag playwright-boilerplate-v<to> --no-tags
git show playwright-boilerplate-v<to>:scripts/harness/update-boilerplate.ts > update-boilerplate.ts
node update-boilerplate.ts --to <to> --dry-run
```

### D2. Applica, risolvi, verifica

```sh
npm run boilerplate:update
git diff --name-only --diff-filter=U   # file con marcatori di conflitto, se presenti
npm install && npm run ai:skills:sync && npm run format && npm run verify:agent
git add -A && git commit -m "chore: update to boilerplate <to>"
```

Quando risolvi un conflitto, mantieni i valori specifici del progetto (URL, browser, i tuoi script) e
accetta le modifiche del boilerplate agli strumenti condivisi. Leggi le note della release di
destinazione per i passaggi che richiedono una decisione. Con un assistente, chiedi: _"Esegui la skill
update-boilerplate per questo repository."_

---

## Risoluzione dei problemi

| Problema                                          | Soluzione                                                                                                                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `browser:check` segnala un browser mancante       | Esegui il comando esatto mostrato nel terminale (ad es. `npx playwright install chromium`).                                                                        |
| `graphify: command not found`                     | Puoi ignorarlo: gli agenti usano in alternativa `.graphify/manifest.json` e `Glob`/`Grep`. Per installarlo: `uv tool install graphifyy && graphify extract .`.     |
| `ai:skills:check` fallisce dopo modifiche manuali | Non modificare i file generati automaticamente. Modifica `.agents/skills/<nome>/SKILL.md` e poi lancia `npm run ai:skills:sync`.                                   |
| Hai mantenuto moduli che non ti servono           | Riesegui lo script di pulizia, ad es. `npm run setup:cleanup -- --layers=ui,api,contract --dry-run`, e poi rilancialo senza `--dry-run`. Il comando è idempotente. |

## Funzionalità

- **Page object suddivisi in tre file**: locator, azioni e classe della pagina restano separati,
  così i file di test (spec) si leggono come una sequenza chiara di passaggi.
- **Fixture composte**: page object e helper vengono iniettati nei test tramite `mergeTests()`,
  evitando codice di setup ripetitivo all'interno delle spec.
- **Un solo login per browser**: un progetto di setup iniziale esegue l'accesso, salva lo stato
  della sessione e lo condivide con tutti i test successivi.
- **Configurazione tipizzata**: le variabili d'ambiente vengono validate all'avvio tramite
  [Zod](https://zod.dev), segnalando subito con un messaggio chiaro eventuali valori mancanti o non validi.
- **Supporto multi-browser**: configurato di default per Chromium, Firefox e WebKit.
- **Qualità del codice**: ESLint, Prettier, TypeScript in modalità `strict` e hook pre-commit con
  Husky e `lint-staged`. Prima di ogni commit, l’hook esegue `npm run format` sui file aggiunti
  all’area di staging.
- **Pronto per la CI**: include un workflow GitHub Actions per eseguire controlli statici e test sui browser.
  La CI esegue `npm run format` sull’intero repository, anche per le pull request aperte da Copilot.
  Se la formattazione modifica file tracciati da Git, il controllo fallisce e mostra le differenze.
- **Ottimizzato per gli assistenti AI**: linee guida condivise in
  [docs/ai/repository-guidelines.md](../ai/repository-guidelines.md) (in inglese) e
  [skill](../ai/HARNESS_GUIDE.md#ai-assistant-skills) riutilizzabili per Claude Code, GitHub Copilot e Codex.

## Rilasci

Per aprire o aggiornare la pull request di rilascio, seleziona **Actions → Release → Run workflow**
su `main`. Per il primo rilascio, `bootstrap-sha` indica il commit che ha fissato la versione 1.0.0.
Le modifiche incompatibili precedenti non incidono sul calcolo della nuova versione.
Prettier lascia invariato il file `CHANGELOG.md` generato da release-please nella radice del progetto.
Il merge della pull request di rilascio aggiorna `.release-please-manifest.json` su `main` e avvia
**Release**, che crea il tag e pubblica automaticamente il rilascio su GitHub. Solo le esecuzioni
manuali possono aprire o aggiornare una pull request di rilascio.

## Requisiti

- Node.js 22.x dalla versione 22.18 oppure Node.js 24 o superiore (TypeScript nativo, senza compilazione)
- npm

## Avvio rapido

```sh
npm ci
npx playwright install --with-deps
npm test
```
