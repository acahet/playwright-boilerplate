# Playwright boilerplate

[English](README.md) · **Italiano**

Esegui test [Playwright](https://playwright.dev) in TypeScript su una demo locale in tre browser.
Poi riutilizza le fixture, i page object e i flussi di lavoro AI per la tua applicazione.

## Avvio rapido

Usa npm con Node.js 22.18 o successivo della serie 22.x, oppure Node.js 24 o superiore.

```sh
npm ci && npx playwright install && npm test
```

Playwright avvia la demo, accede una volta per browser e verifica il riuso della sessione,
il logout e la validazione del modulo in Chromium, Firefox e WebKit. Non servono account esterni o database.

**Graphify facoltativo** con [uv](https://docs.astral.sh/uv/) per cercare nel codice locale

```sh
uv tool install graphifyy && graphify extract .
```

## Guide

| Da dove partire                                           | Cosa trovi                                                |
| --------------------------------------------------------- | --------------------------------------------------------- |
| [Configurazione](docs/setup/SETUP.it.md)                  | Nuovi progetti, suite esistenti, monorepo e aggiornamenti |
| [Guida all’harness](docs/ai/HARNESS_GUIDE.it.md)          | Ruoli degli agenti, piani di test e verifiche             |
| [Regole del repository](docs/ai/repository-guidelines.md) | Page object, fixture, dati di test e contratti API        |

[9 ricette in inglese](docs/ai/HARNESS_GUIDE.md#how-to-use-it) ·
[Catalogo delle skill](docs/ai/HARNESS_GUIDE.md#ai-assistant-skills) ·
[Opzioni di pulizia](docs/setup/SETUP.en.md#npm-run-setupcleanup) ·
[Rilasci](docs/setup/SETUP.it.md#rilasci)

## Come funziona l’harness

```mermaid
flowchart LR
  A[Storia o documento] --> B[Piano di test] --> C{Revisione umana}
  C -->|Da rivedere| B
  C -->|Approvato| D[Scrittura dei test] --> E[Verifica] --> F[Commit]
```

Cinque livelli guidano il lavoro di persone e agenti.

1. **Costituzione** — definisce le regole MUST, SHOULD e WON'T per ogni modifica.
2. **Skill modulari** — suddividono attività come la pianificazione e il debug in passaggi ripetibili.
3. **Grafo della conoscenza** — aiuta a trovare fixture e funzioni già disponibili.
4. **Hook e controlli pre-commit** — rilevano violazioni delle regole e verificano i file in staging.
5. **Verifica** — esegue controlli statici, test unitari e spec Playwright interessate.

## Subagenti e skill principali

Quattro ruoli QA predefiniti per Claude Code in [`.claude/agents/`](.claude/agents/) (più un quinto facoltativo per la manutenzione).

| Ruolo        | Subagente                       | Compito                                                     |
| ------------ | ------------------------------- | ----------------------------------------------------------- |
| Indexer      | `doc-ingester`                  | Converte le specifiche in Markdown                          |
| Test Analyst | `scenario-discoverer`           | Crea il piano da regole di business e flussi riutilizzabili |
| Gatekeeper   | `scenario-reviewer`             | Segnala lacune di copertura e chiede l’approvazione         |
| Automator    | `test-writer`                   | Implementa e verifica il piano approvato                    |
| Maintainer   | `test-maintainer` (facoltativo) | Corregge le spec esistenti se configurato                   |

Usa `/<skill>` in Claude Code o Copilot e `$<skill>` in Codex.

- **Pianifica** con `discover-test-scenarios` e rivedi il piano con `review-scenarios`.
- **Implementa** il piano approvato con `autonomous-task`.
- **Mantieni** i test esistenti con `debug-test` e `refactor-spec`.

### Accessibilità in base al rischio

`accessibility-checks` parte dai flussi reali dell’app. Raggruppa i controlli statici in una o due
scansioni con `@axe-core/playwright` per schermata, poi verifica tastiera, focus e annunci
dove queste interazioni incidono sull’attività.

### Lezioni del progetto

Gatekeeper controlla le regole e dopo ogni verdetto chiede se c’è una lezione da aggiungere.
Conferma ogni voce **Rule / Why / Do this** prima di salvarla. Imposta `troubleshootPath` nel
[profilo del progetto](config/project-profile.json) per riutilizzare una guida esistente oppure usa il
[modello predefinito](docs/ai/troubleshoot.md).

### Tracciabilità a zero token

La [PR #80](https://github.com/acahet/playwright-boilerplate/pull/80) propone un controllo locale al pre-commit
che richiede un riferimento `@BR-12`, `@TC-34` o un ticket per ogni spec in staging. Puoi scrivere la bozza
e aggiungere il riferimento prima del commit. Il controllo non richiede chiamate AI.

## Comandi principali

| Comando                                 | Scopo                                          |
| --------------------------------------- | ---------------------------------------------- |
| `npm test`                              | Esegue la suite senza i test distruttivi       |
| `npm run test:smoke`                    | Verifica i flussi critici                      |
| `npm run test:ui`                       | Apre la modalità interattiva                   |
| `npm run verify:agent`                  | Esegue i controlli e le spec modificate        |
| `npm run runs:baseline`                 | Salva l’ultima esecuzione come riferimento     |
| `npm run runs:compare`                  | Individua regressioni rispetto al riferimento  |
| `npm run ai:skills:sync`                | Rigenera i file delle skill per gli assistenti |
| `npm run setup:cleanup -- --dry-run`    | Mostra cosa eliminerebbe il bootstrap          |
| `npm run boilerplate:update -- --check` | Mostra gli aggiornamenti prima di applicarli   |

## Struttura del progetto

```text
src/
  tests/        Spec Playwright
  pages/        Page object
  data/         Dati di test
  config/       Configurazione di esecuzione
lib/            Fixture e funzioni comuni
config/         Profilo del progetto
.agents/skills/ Flussi AI condivisi
docs/           Guide e piani di test
unit-tests/     Test degli strumenti
```

## Ringraziamenti

Il modello MUST / SHOULD / WON'T della Costituzione è un adattamento di quello usato in
[agentic-playwright](https://github.com/idavidov13/agentic-playwright) di Ivan Davidov, distribuito con licenza MIT.

## Licenza

[MIT](LICENSE).
