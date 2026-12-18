# Playwright boilerplate

🇬🇧 [Read in English](README.md)

Un punto di partenza pronto all'uso per i test end-to-end con [Playwright](https://playwright.dev)
e TypeScript. Offre una struttura di progetto pulita e convenzioni collaudate, permettendoti di
scrivere i test per la tua applicazione fin dal primo giorno, senza dover prima costruire
l'intera architettura.

Funziona fin da subito: include una piccola applicazione demo locale, quindi `npm test` gira
senza bisogno di account esterni, database o server attivi.

🤖 **Come funziona l'harness AI e da quale skill partire:** [Guida all'harness (Italiano)](docs/ai/HARNESS_GUIDE.it.md) · [Harness guide (English)](docs/ai/HARNESS_GUIDE.md)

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
  [docs/ai/repository-guidelines.md](docs/ai/repository-guidelines.md) (in inglese) e
  [skill](#skill-per-gli-assistenti-ai) riutilizzabili per Claude Code, GitHub Copilot e Codex.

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

## Come si usa

Avvia una skill con `/<skill>` in Claude Code o Copilot, oppure `$<skill>` in Codex. Puoi anche
descrivere il compito a parole: l'assistente sceglie la skill. Le ricette complete sono nel
[README in inglese](README.md#how-to-use-it).

| Hai…                                           | Ricetta                                                                                             |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Una specifica in PDF, Word, Excel o PowerPoint | `markitdown` → `/discover-test-scenarios` → `/review-scenarios` → approvazione → `/autonomous-task` |
| Un ticket o una user story                     | `/acceptance-criteria` → poi come sopra da `/discover-test-scenarios`                               |
| Test esistenti da revisionare                  | `/pom-reviewer`, `/refactor-spec`, `/review-branch <branch>`, `/investigate-pr <numero>`            |
| Un piano di test scritto da altri              | `/review-scenarios docs/test-plans/<piano>.md`                                                      |
| Un test che fallisce o è instabile             | `/debug-test <spec>` → `/log-test-error`; `npm run runs:compare`                                    |
| Il dubbio se automatizzare                     | `/automation-roi` → `docs/automation-decisions/<tema>.md` → approvazione                            |
| Una schermata da verificare                    | `/accessibility-checks`, `/security-tests`                                                          |
| Un progetto da aggiornare o estendere          | `npm run boilerplate:update`, `/add-layer`                                                          |

### Da un documento ai test

1. Converti il documento in Markdown (una volta: `uv tool install "markitdown[all]"`):

   ```sh
   mkdir -p ../functional-docs
   markitdown specifica.pdf > ../functional-docs/specifica.md
   markitdown regole.docx   > ../functional-docs/regole.md
   markitdown prezzi.xlsx   > ../functional-docs/prezzi.md   # ogni foglio diventa una tabella
   ```

   Controlla il risultato: un PDF scansionato non contiene testo e va prima passato all'OCR.

2. Aggiungi `FUNCTIONAL_DOCS_DIR=../functional-docs` al file `.env`.
3. Esegui `/discover-test-scenarios` indicando la funzionalità: scrive `docs/test-plans/<funzionalità>.md`.
4. Facoltativo: approfondisci con `/boundary-and-risk-analysis`, `/state-transitions`,
   `/accessibility-checks`, `/security-tests` e `/test-pyramid-layers`.
5. Esegui `/review-scenarios` finché il verdetto è READY, poi aggiungi tu `Approved-By: human`.
6. Esegui `/autonomous-task docs/test-plans/<funzionalità>.md`.
7. Confronta le esecuzioni con `npm run runs:baseline` prima e `npm run runs:compare` dopo.

Nessuna risposta non vale come approvazione.
