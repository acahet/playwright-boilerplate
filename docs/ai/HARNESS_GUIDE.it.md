# Guida all'Agent Harness (1 pagina)

🇬🇧 [Read in English](HARNESS_GUIDE.md)

## 1. Cos'è questo Agent Harness? (Modello a 5 livelli)

L'harness è l'insieme di regole, guide, indici e controlli che tengono l'assistente AI dentro le
convenzioni del repository.

| #   | Livello                    | Analogia                                              | Dove si trova                                   |
| --- | -------------------------- | ----------------------------------------------------- | ----------------------------------------------- |
| 1   | **Costituzione**           | Le regole di casa che nessuno può violare             | `AGENTS.md`, `docs/ai/repository-guidelines.md` |
| 2   | **Skill modulari**         | Guide mirate, aperte solo quando servono              | `.agents/skills/*/SKILL.md`                     |
| 3   | **Knowledge graph locale** | Una mappa ricercabile di codice e requisiti reali     | `graphify-out/`, `docs/functional-analysis/md/` |
| 4   | **Guardrail meccanici**    | Una rete di sicurezza che agisce durante le modifiche | `.claude/settings.json` + `.claude/scripts/`    |
| 5   | **Verification gate**      | Il controllo finale prima della revisione umana       | `npm run verify:agent`                          |

1. **Costituzione** — niente XPath, niente attese fisse, Page Object Model rigoroso, contract check
   solo tramite Playwright con Zod `.passthrough()`, verifica reflow solo desktop a `320px`.
2. **Skill** — basate su ISTQB/WCAG; piccole e legate al compito, così il prompt resta corto e l'AI
   resta sul tema.
3. **Knowledge graph** — indicizza il codice e le specifiche funzionali (PDF/Word convertiti in
   Markdown con `markitdown`): l'AI cerca Page Object e requisiti reali invece di indovinare.
4. **Guardrail** — gli hook bloccano le violazioni durante la modifica, impongono prima la ricerca
   nel grafo e formattano il codice al salvataggio.
5. **Gate** — lint, type check, format check, unit test, controllo linee guida e spec interessate.

## 2. Da quale skill parto?

Regola d'oro: **`discover-test-scenarios` → `review-scenarios` (approvazione umana) → implementa →
`review-branch`**.

| Situazione                                       | Parti da                                    |
| ------------------------------------------------ | ------------------------------------------- |
| Repo nuovo o esistente che adotta il boilerplate | `bootstrap-repo`                            |
| Layer potato (API, a11y, ZAP…) che ora serve     | `add-layer`                                 |
| Nuova feature o ticket, nessun piano             | `discover-test-scenarios`                   |
| Esiste un piano di test da verificare            | `review-scenarios` (poi approvazione umana) |
| Pagina senza page object                         | `create-page-object`                        |
| Spec con locator grezzi o dati hard-coded        | `refactor-spec`                             |
| Test che fallisce o instabile                    | `debug-test`                                |
| Page object/spec appena scritti o modificati     | `pom-reviewer`                              |
| Branch pronto al merge                           | `review-branch`                             |
| Non so, voglio il lavoro finito end to end       | `autonomous-task`                           |

`delegate-to-claude` (Codex che guida Claude) non è ancora in `.agents/skills/` di questo repo:
aggiungila prima di usarla.

## Routing dei subagent (Claude Code)

Quattro subagent di Claude Code in `.claude/agents/` dividono il flusso QA; nickname e modelli sono configurabili in `bootstrap-repo`.

| Nickname     | Subagent (`name:`)    | Model    | Tools                               | Role                                                                    |
| ------------ | --------------------- | -------- | ----------------------------------- | ----------------------------------------------------------------------- |
| Indexer      | `doc-ingester`        | `haiku`  | Bash, Read, Glob                    | `npm run docs:ingest`, verify `docs/functional-analysis/md/`, PII check |
| Test Analyst | `scenario-discoverer` | `sonnet` | Read, Grep, Glob, Write             | Drafts the plan in `docs/test-plans/`, no specs                         |
| Gatekeeper   | `scenario-reviewer`   | `opus`   | Read, Grep, Glob (read-only)        | Audits gaps, mocks and a11y, then waits for human sign-off              |
| Automator    | `test-writer`         | `sonnet` | Read, Grep, Glob, Write, Edit, Bash | Only after approval: Zod, POMs, specs, `npm run verify:agent`           |

```mermaid
flowchart LR
    Docs["PDF / Word / MD Specs"] --> Ingest["Indexer (doc-ingester)<br/>Model: haiku<br/>docs:ingest + PII check"]
    Ingest --> Discover["Test Analyst (scenario-discoverer)<br/>Model: sonnet<br/>Drafts test plan"]
    Discover --> Review["Gatekeeper (scenario-reviewer)<br/>Model: opus (Read-Only)<br/>Audits gaps, mocks & a11y"]
    Review --> Gate{"Human Sign-Off<br/>Approve test plan"}
    Gate -- "Changes needed" --> Discover
    Gate -- "Approved" --> Write["Automator (test-writer)<br/>Model: sonnet / haiku<br/>Writes Zod, POMs & specs"]
    Write --> Verify["npm run verify:agent"]
    Verify --> Graphify["Refresh graphify-out/"]
```

## 3. Come prevenire le allucinazioni

- **Grounding:** l'AI cerca in `graphify-out/` e nelle specifiche ingerite prima di rispondere o modificare.
- **Skill piccole e mirate:** meno contesto, meno passaggi inventati.
- **Approvazione umana dei piani di test** prima di scrivere codice.
- **Validazione Zod dei contratti** (`.passthrough()`) sui mock: una forma di risposta inventata fallisce subito.
- **Hook e verify gate:** le violazioni sono bloccate durante la modifica e `npm run verify:agent` deve passare.

## 4. Pitch di architettura in 60 secondi

"Testiamo con Playwright e TypeScript, con un Page Object Model rigoroso: locator, azioni e classi
di pagina sono separati, così le spec si leggono come passaggi semplici. Regole come niente XPath e
niente attese fisse sono scritte una volta sola in una costituzione. Sopra c'è un agent harness:
piccole skill guidano ogni compito, un knowledge graph locale permette all'AI di cercare codice e
requisiti reali invece di indovinare, gli hook fermano gli errori mentre modifica, e un solo
comando, `npm run verify:agent`, controlla tutto prima della revisione umana. Le persone decidono
il piano; l'AI svolge il lavoro ripetitivo."
