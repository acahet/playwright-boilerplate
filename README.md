# Playwright boilerplate

**English** · [Italiano](README.it.md)

Run [Playwright](https://playwright.dev) tests in TypeScript against a local demo in three browsers.
Bring your own app when you're ready and reuse the fixtures, page objects and AI workflows.

## Quick Start

Use npm with Node.js 22.18+ on the 22.x line or Node.js 24+.

```sh
npm ci && npx playwright install && npm test
```

Playwright starts the demo, signs in once per browser and checks session reuse, sign-out
and form validation in Chromium, Firefox and WebKit. No external account or database is needed.

**Optional Graphify setup** with [uv](https://docs.astral.sh/uv/) for local code search

```sh
uv tool install graphifyy && graphify extract .
```

## Guides

| Start here                                                | What you'll find                                      |
| --------------------------------------------------------- | ----------------------------------------------------- |
| [Setup](docs/setup/SETUP.en.md)                           | New projects, existing suites, monorepos and upgrades |
| [Harness guide](docs/ai/HARNESS_GUIDE.md)                 | Agent routing, test plans and verification            |
| [Repository guidelines](docs/ai/repository-guidelines.md) | Page objects, fixtures, test data and API contracts   |

[9 recipes](docs/ai/HARNESS_GUIDE.md#how-to-use-it) ·
[Skill catalogue](docs/ai/HARNESS_GUIDE.md#ai-assistant-skills) ·
[Cleanup flags](docs/setup/SETUP.en.md#npm-run-setupcleanup) ·
[Releases](docs/setup/SETUP.en.md#versioning-and-releases)

## How the Harness Works

```mermaid
flowchart LR
  A[Story or document] --> B[Test plan] --> C{Human review}
  C -->|Revise| B
  C -->|Approve| D[Write tests] --> E[Verify] --> F[Commit]
```

Five layers support the same workflow for people and agents.

1. **Constitution** sets MUST, SHOULD and WON'T rules for every change.
2. **Modular skills** turn tasks such as planning or debugging into repeatable steps.
3. **Knowledge graph** helps agents find existing fixtures and helpers before writing more.
4. **Hooks and pre-commit gates** catch convention violations and check staged files.
5. **Verification** runs static checks, unit tests and affected Playwright specs.

## Subagents & Key Skills

This project includes four Claude Code QA roles in [`.claude/agents/`](.claude/agents/). Projects can add a fifth for maintenance.

| Role         | Subagent                     | Responsibility                                       |
| ------------ | ---------------------------- | ---------------------------------------------------- |
| Indexer      | `doc-ingester`               | Converts specifications to Markdown                  |
| Test Analyst | `scenario-discoverer`        | Drafts a plan from business rules and reusable flows |
| Gatekeeper   | `scenario-reviewer`          | Flags coverage gaps and requests human approval      |
| Automator    | `test-writer`                | Implements and verifies the approved plan            |
| Maintainer   | `test-maintainer` (optional) | Repairs existing specs when configured               |

Use `/<skill>` in Claude Code or Copilot and `$<skill>` in Codex.

- **Plan** with `discover-test-scenarios` and review with `review-scenarios`.
- **Implement** an approved plan with `autonomous-task`.
- **Maintain** existing tests with `debug-test` and `refactor-spec`.

### Accessibility by risk

`accessibility-checks` starts with actual app flows. Group static checks into one or two
`@axe-core/playwright` scans per view, then test keyboard use, focus and announcements
where those interactions affect the task.

### Project lessons

Gatekeeper checks existing rules and asks after each verdict whether there's a lesson to add.
Confirm each **Rule / Why / Do this** entry before saving it. Set `troubleshootPath` in the
[project profile](config/project-profile.json) to reuse your own guide or use the
[default template](docs/ai/troubleshoot.md).

### Zero-token traceability

[PR #80](https://github.com/acahet/playwright-boilerplate/pull/80) proposes a local pre-commit check
for one `@BR-12`, `@TC-34` or ticket reference per staged spec. Draft freely and add the reference
before committing. The check makes no AI calls.

## Key Scripts

| Command                                 | Purpose                                         |
| --------------------------------------- | ----------------------------------------------- |
| `npm test`                              | Run the default suite without destructive tests |
| `npm run test:smoke`                    | Check critical flows                            |
| `npm run test:ui`                       | Explore tests interactively                     |
| `npm run verify:agent`                  | Run checks and changed specs                    |
| `npm run runs:baseline`                 | Save the last run for comparison                |
| `npm run runs:compare`                  | Find regressions against the baseline           |
| `npm run ai:skills:sync`                | Regenerate assistant entry points               |
| `npm run setup:cleanup -- --dry-run`    | Preview what bootstrap would remove             |
| `npm run boilerplate:update -- --check` | Preview updates before applying them            |

## Project Structure

```text
src/
  tests/        Playwright specs
  pages/        Page objects
  data/         Test data
  config/       Runtime configuration
lib/            Shared fixtures and helpers
config/         Project profile
.agents/skills/ Shared AI workflows
docs/           Guides and test plans
unit-tests/     Tooling tests
```

## Acknowledgments

The Constitution’s MUST / SHOULD / WON'T pattern comes from Ivan Davidov’s MIT-licensed
[agentic-playwright](https://github.com/idavidov13/agentic-playwright).

## Licence

[MIT](LICENSE).
