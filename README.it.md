# Playwright boilerplate

🇬🇧 [Read in English](README.md)

Un punto di partenza pronto all'uso per i test end-to-end con [Playwright](https://playwright.dev)
e TypeScript. Offre una struttura di progetto pulita e convenzioni collaudate, così puoi scrivere i
test per la tua applicazione fin dal primo giorno invece di costruire prima l'impalcatura.

Funziona subito: include una piccola applicazione demo locale, quindi `npm test` passa senza
account esterni, database o server.

## Funzionalità

- **Page object in tre file**: locator, azioni e classe della pagina restano separati, così le spec
  si leggono come semplici passaggi.
- **Fixture composte**: page object e helper vengono iniettati nei test tramite `mergeTests()`,
  senza codice di setup dentro le spec.
- **Un solo login per browser**: un progetto di setup esegue l'accesso, salva la sessione e ogni
  test la riutilizza.
- **Configurazione tipizzata**: le variabili d'ambiente sono validate con [Zod](https://zod.dev)
  all'avvio, quindi un valore mancante o non valido fallisce subito con un messaggio chiaro.
- **Multi-browser**: Chromium, Firefox e WebKit di default.
- **Strumenti di qualità**: ESLint, Prettier, TypeScript in modalità strict e un hook pre-commit
  Husky con lint-staged.
- **Pronto per la CI**: un workflow GitHub Actions per controlli e test sui browser.
- **Pensato per gli assistenti AI**: linee guida condivise in
  [docs/ai/repository-guidelines.md](docs/ai/repository-guidelines.md) (in inglese) e
  [skill](#skill-per-gli-assistenti-ai) riutilizzabili per Claude Code, GitHub Copilot e Codex.

## Requisiti

- Node.js 22 o superiore
- npm

## Avvio rapido

```sh
npm ci
npx playwright install --with-deps
npm test
```

Playwright avvia l'applicazione demo su `http://127.0.0.1:4173`, esegue l'accesso una volta per
browser e lancia le spec di esempio (riuso della sessione, logout e validazione del form) su tutti e
tre i browser.

> Il login della demo salva solo un nome visualizzato in `localStorage`. È un segnaposto, non un
> sistema di autenticazione sicuro.

## Script

| Comando                                          | Cosa fa                                                                                                             |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `npm test`                                       | Esegue tutti i test su tutti i browser, esclusi i `@destructive`                                                    |
| `npm run test:ci`                                | Come `npm test` più `--forbid-only` (come in CI)                                                                    |
| `npm run test:changed` / `test:changed:main`     | Esegue solo gli spec modificati rispetto a `HEAD` / `main`                                                          |
| `npm run test:debug`                             | Esegue con l'inspector di Playwright (`--debug`)                                                                    |
| `npm run test:smoke` / `test:regression`         | Esegue solo la suite `@smoke` o `@regression`                                                                       |
| `npm run test:destructive`                       | Esegue solo i test `@destructive`                                                                                   |
| `npm run test:chromium` / `:firefox` / `:webkit` | Esegue i test su un solo browser                                                                                    |
| `npm run test:headed`                            | Esegue i test con il browser visibile                                                                               |
| `npm run test:ui`                                | Apre la UI mode di Playwright                                                                                       |
| `npm run test:list`                              | Elenca i test senza eseguirli                                                                                       |
| `npm run test:unit`                              | Esegue gli unit test `node:test`                                                                                    |
| `npm run report`                                 | Apre l'ultimo report HTML                                                                                           |
| `npm run guidelines:check`                       | Verifica le linee guida controllabili in automatico                                                                 |
| `npm run verify:agent`                           | Gate fail-fast: linee guida, tipi, lint, formato, unit, spec modificate                                             |
| `npm run ai:skills:sync` / `ai:skills:check`     | Genera, o verifica, gli entry point AI degli assistenti abilitati                                                   |
| `npm run setup:cleanup`                          | Elimina assistenti, browser e funzionalità non usati ([dettagli](#bootstrap-di-un-progetto-tieni-solo-ciò-che-usi)) |
| `npm run browser:check`                          | Verifica che i browser usati da `playwright.config.ts` siano installati                                             |
| `npm run type:check`                             | Controllo dei tipi con `tsc`                                                                                        |
| `npm run lint` / `lint:fix`                      | Lint con ESLint, con correzioni automatiche opzionali                                                               |
| `npm run format` / `format:check`                | Formatta, o verifica la formattazione, con Prettier                                                                 |

## Tag dei test

Ogni test UI ha esattamente un tag di suite nelle opzioni di Playwright: `{ tag: '@smoke' }` per i
controlli critici e rapidi, `{ tag: '@regression' }` per tutto il resto. Un test che modifica dati
condivisi riceve anche `'@destructive'` (`{ tag: ['@regression', '@destructive'] }`).

- `npm test` e gli script per singolo browser saltano i test `@destructive`.
- `npm run test:smoke`, `test:regression` e `test:destructive` eseguono un solo tag. Passano da
  `scripts/run-suite.mjs`, che applica il tag solo ai progetti degli spec: un semplice `--grep`
  filtrerebbe anche i test di setup dell'autenticazione da cui dipendono tutti i progetti, e nessuna
  sessione verrebbe salvata.
- La regola `spec-missing-suite-tag` fa fallire un test UI senza esattamente un tag di suite.

## Struttura del progetto

```text
.
├── config/
│   └── project-profile.json   # Assistenti AI abilitati (e scelte di setup:cleanup)
├── lib/
│   ├── api/            # Costanti degli status HTTP e classificazione degli errori
│   ├── auth/           # Percorsi dello storage state e helper di setup
│   ├── fixtures/       # Fixture composte con mergeTests() (page object)
│   └── reporting/      # Tipi ed etichette dei motivi di errore per i report
├── src/
│   ├── config/
│   │   ├── environments/   # Configurazione di runtime già validata
│   │   └── schemas/        # Schemi Zod per ambiente e utenti
│   ├── data/               # Dati di test: <dominio>.data.ts (input e valori attesi)
│   ├── pages/<dominio>/    # Page object: <Nome>Locators, <Nome>Actions, <Nome>Page
│   ├── shared/types/       # Tipi TypeScript condivisi
│   └── tests/
│       ├── setup/          # Setup dell'autenticazione per browser
│       └── ui/<dominio>/   # Spec UI
├── scripts/
│   ├── demo-server.mjs             # Applicazione demo locale usata dagli esempi
│   └── run-suite.mjs               # Esegue una suite per tag senza filtrare il setup auth
├── docs/
│   └── ai/                         # Linee guida condivise del repository
├── unit-tests/             # Unit test node:test per le regole delle linee guida
└── playwright.config.ts
```

Gli import usano gli alias `@lib/*`, `@fixtures/*`, `@pages/*`, `@config/*`, `@shared/*` e `@data/*`.

## Com'è fatto un test

```ts
import { test, expect } from '@fixtures/base';

test('signs out of the example app', { tag: '@regression' }, async ({ examplePage }) => {
  await examplePage.do.open();
  await examplePage.do.signOut();
  await expect(examplePage.on.displayName).toBeVisible();
});
```

`examplePage.on` contiene i locator ed `examplePage.do` contiene le azioni. Entrambi provengono dal
page object in `src/pages/example/`.

## Adattarlo alla tua applicazione

1. Copia `.env.example` in `.env`, poi imposta `ENV=test` e `BASE_URL` con l'URL della tua
   applicazione. Con `ENV=test` il server demo non viene avviato.
2. Sostituisci il page object di esempio in `src/pages/example/` con i tuoi, mantenendo la
   suddivisione Locators / Actions / Page.
3. Aggiorna `src/tests/setup/auth.ui.setup.ts` con il tuo vero flusso di login. Verifica che
   l'accesso sia riuscito prima di salvare lo stato ed evita attese fisse.
4. Registra i tuoi page object in `lib/fixtures/page-fixture.ts`.
5. Sostituisci le spec di esempio in `src/tests/ui/`.
6. Aggiungi utenti e impostazioni tramite gli schemi Zod in `src/config/schemas/`. Leggi le
   credenziali da variabili d'ambiente o secret della CI e non committarle mai.

### Note sullo stato di autenticazione

- La sessione viene salvata per ogni ambiente e browser in `.auth/<env>/<browser>.json`. Viene
  rigenerata a ogni esecuzione ed è ignorata da Git.
- Playwright salva cookie e `localStorage`. Se la tua applicazione usa `sessionStorage`, devi
  salvarlo e ripristinarlo tu.
- I test che modificano lo stato dell'account lato server dovrebbero usare un account diverso per
  ogni worker.

## Bootstrap di un progetto (tieni solo ciò che usi)

Il template contiene tutto: tre assistenti AI, tre browser desktop, page object per la UI e i
controlli opzionali di accessibilità e sicurezza ZAP. Adottarlo per un progetto significa ridurlo
all'essenziale. La skill `bootstrap-repo` lo fa in modo interattivo e `npm run setup:cleanup`
applica il risultato.

### Topologie

1. **Boilerplate standalone nuovo**: hai clonato questo repository per iniziare un nuovo progetto di
   test. Tutti i passaggi vengono eseguiti sul posto.
2. **Repo Playwright esistente**: hai già un `playwright.config.*` e delle spec. La skill si adatta ai
   tuoi percorsi e al tuo file di fixture e non riscrive i tuoi test; sposta il codice nei page
   object in un secondo momento con `refactor-spec`.
3. **Monolite / monorepo frontend**: la configurazione AI (`AGENTS.md`, `CLAUDE.md`, `.claude/`,
   `.github/`, `.agents/skills/`) resta nella root, Playwright vive in `e2e/` con script e
   configurazione propri e `webServer` avvia l'applicazione.

### Il prompt `bootstrap-repo`

Chiedi al tuo assistente di eseguire `bootstrap-repo` (`/bootstrap-repo` in Claude Code e Copilot,
`$bootstrap-repo` in Codex). Rileva la topologia e poi chiede, una domanda alla volta:

1. **Assistenti AI**: `claude`, `copilot`, `codex` o un sottoinsieme come `claude,copilot`.
2. **Browser ed emulazione mobile**: solo `chromium`, `chromium,firefox`, tutti i browser desktop,
   oppure desktop più mobile (`Pixel 7` usa Chromium, `iPhone 15` usa WebKit).
3. **Funzionalità**: page object per la UI oppure solo API; accessibilità (`setup-a11y` chiede il
   livello WCAG di riferimento e fissa `@axe-core/playwright`); scansione ZAP passiva
   (`setup-zap-passive` fissa versione e immagine di ZAP e propone un'esecuzione locale e un
   workflow GitHub); la knowledge graph opzionale `graphify-out/`.

Poi esegue `setup:cleanup`, che elimina anche le skill una tantum `bootstrap-repo`, `setup-a11y` e
`setup-zap-passive`, lancia `npm run ai:skills:sync` e termina con `npm run verify:agent`.

### `npm run setup:cleanup`

```sh
npm run setup:cleanup -- --agents=claude,copilot --browsers=chromium,pixel-7 --no-zap
```

| Flag                  | Effetto                                                                                                                                                                                                               |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--agents=<elenco>`   | Mantiene `claude`, `copilot`, `codex` o un sottoinsieme separato da virgole. Elimina il resto (`.claude/` e `CLAUDE.md`; `.github/prompts/` e `.github/copilot-instructions.md`; `AGENTS.md` se resta solo `claude`). |
| `--browsers=<elenco>` | Mantiene `chromium`, `firefox`, `webkit`, `all-desktop`, `pixel-7`, `iphone-15`. Riduce `playwright.config.ts`, la matrice browser della CI e gli script `test:<browser>`.                                            |
| `--api-only`          | Niente UI: rimuove `src/pages/`, le spec UI, il setup di autenticazione, le fixture dei page object e la skill `pom-reviewer`, e lascia un solo progetto `api`. Non si combina con `--browsers`.                      |
| `--no-a11y`           | Rimuove il collegamento ad axe-core, la configurazione e le spec a11y e la skill `a11y`.                                                                                                                              |
| `--no-zap`            | Rimuove `config/zap/`, `scripts/security/`, il workflow ZAP e l'instradamento `ZAP_PROXY_URL`.                                                                                                                        |
| `--no-graphify`       | Rimuove `graphify-out/`.                                                                                                                                                                                              |
| `--dry-run`           | Elenca ogni modifica senza applicarla.                                                                                                                                                                                |

La scelta è salvata in [`config/project-profile.json`](config/project-profile.json)
(`aiAgents: "all"` di default). `npm run ai:skills:sync` e `ai:skills:check` la leggono, quindi
generano e verificano solo gli assistenti che hai mantenuto; `--agents=...` la sovrascrive per una
sola esecuzione. `npm run browser:check` ricava i browser necessari dai `projects` di
`playwright.config.ts` e fallisce con il comando esatto `npx playwright install <engine>` quando ne
manca uno, così ogni macchina usa gli stessi binari. Con `--strict` fallisce anche per i motori
installati ma non usati.

## Integrazione continua

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) viene eseguito sui push su `main`, `ui-a11y` e `ui-a11y-dast`, sulle
pull request e su richiesta. Controlla i tipi, esegue il lint, verifica le linee guida del repository, lancia gli unit test, verifica la formattazione, controlla
che gli entry point delle skill AI siano sincronizzati, verifica che il tag dell'immagine Playwright corrisponda alla versione fissata di `@playwright/test`, lancia tutti i test sui browser e carica il
report HTML come artifact. Non richiede secret né servizi esterni.

## Varianti

Il template è distribuito come tre branch sovrapposti; scegli quello adatto alle esigenze del team.

| Branch         | Cosa contiene                                                                             | Quando sceglierlo                                       |
| -------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `main`         | Solo test UI: page object, fixture, tag, regole delle linee guida, skill AI **(sei qui)** | Servono solo test funzionali UI.                        |
| `ui-a11y`      | `main` più le scansioni di accessibilità axe-core e la skill `a11y-reviewer`              | Vuoi verificare anche l'accessibilità di ogni stato UI. |
| `ui-a11y-dast` | `ui-a11y` più la suite di scansione passiva OWASP ZAP                                     | Vuoi anche la scansione di sicurezza passiva (DAST).    |

Regola di manutenzione: correggi e modifica le parti condivise solo su `main`, poi unisci `main` in
`ui-a11y` e `ui-a11y` in `ui-a11y-dast`, in questo ordine.

## Skill per gli assistenti AI

Le skill sono flussi di lavoro passo passo che gli assistenti AI possono eseguire su richiesta.
Ognuna è scritta una sola volta in `.agents/skills/<nome>/SKILL.md` (in inglese) ed è condivisa da
tutti gli assistenti supportati.

| Skill                   | Cosa fa                                                                      |
| ----------------------- | ---------------------------------------------------------------------------- |
| `create-page-object`    | Crea un page object e la prima spec partendo dall'applicazione reale         |
| `pom-reviewer`          | Verifica page object e spec rispetto alle regole del Page Object Model       |
| `refactor-spec`         | Sposta locator e interazioni dalla spec ai page object                       |
| `review-branch`         | Revisiona il diff di un branch locale, esegue i controlli e riporta l'esito  |
| `investigate-pr`        | Raccoglie diff, review e stato CI di una PR GitHub prima della revisione     |
| `pr-description-writer` | Prepara la descrizione di una PR e segnala modifiche non correlate           |
| `debug-test`            | Analizza un test fallito o instabile e ne corregge la causa                  |
| `log-test-error`        | Diagnostica un errore dei test e lo registra in `docs/troubleshooting.md`    |
| `safe-rename`           | Modifica un valore condiviso dopo averne trovato tutti gli utilizzi          |
| `review-scenarios`      | Verifica che i piani di test siano completi e pronti per l'automazione       |
| `bootstrap-repo`        | Una tantum: configura il boilerplate per un progetto ed elimina il non usato |
| `setup-a11y`            | Opzionale: collega axe-core con regole WCAG fissate e condivise              |
| `setup-zap-passive`     | Opzionale: fissa OWASP ZAP e aggiunge un controllo sugli alert passivi       |

Dopo aver aggiunto o modificato una skill, esegui `npm run ai:skills:sync`. Genera gli entry point
per ogni assistente: `.claude/skills/` e `.claude/agents/` per Claude Code, `.github/prompts/` per
Copilot e l'elenco delle skill in `AGENTS.md` per Codex. Vengono generati solo gli assistenti
abilitati in `config/project-profile.json`. Non modificare mai a mano questi file generati.

Per Claude Code, `.claude/settings.json` aggiunge anche due hook: uno blocca le modifiche che
violano le linee guida verificabili in automatico (per esempio i selettori XPath), l'altro esegue
lint e formattazione su ogni file TypeScript appena scritto. Impedisce inoltre all'assistente di
leggere o modificare `.env`.

## Licenza

MIT, vedi [LICENSE](LICENSE).

## Convenzioni

Le convenzioni per page object, fixture, autenticazione, e copertura API sono in
[docs/ai/repository-guidelines.md](docs/ai/repository-guidelines.md) (in inglese). Sono scritte sia
per le persone sia per gli assistenti AI.

Prima di aprire una pull request, esegui:

```sh
npm run type:check && npm run lint && npm run format:check && npm test
```
