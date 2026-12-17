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
Dopo il merge, esegui di nuovo **Release** su `main` per creare il tag e pubblicare il rilascio su GitHub.

## Requisiti

- Node.js 22.x dalla versione 22.18 oppure Node.js 24 o superiore (TypeScript nativo, senza compilazione)
- npm

## Avvio rapido

```sh
npm ci
npx playwright install --with-deps
npm test
```
