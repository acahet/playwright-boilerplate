---
name: grill-with-docs
description: A relentless interview to sharpen a plan or design, which also creates docs (ADR's and glossary) as we go.
disable-model-invocation: true
---

Call the Skill tool for "grilling" to run the full interview.

After the grilling session is complete and the user has confirmed a shared understanding, write a concise decision note to `docs/decisions/<topic>-decision.md`. Create `docs/decisions/` if it does not exist; use kebab-case for the filename derived from the topic discussed.

The note must capture:

- **Decision**: what was decided and why
- **Alternatives considered**: what was discussed and rejected
- **Constraints**: any accessibility (WCAG 2.2 AA), security (OWASP ASVS Level 2) or Playwright-layer constraints that shaped the decision
- **Date**: today's date
