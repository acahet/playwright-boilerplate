---
name: boundary-and-risk-analysis
description: Choose how to cover a function from a functional analysis, following ISTQB Certified Tester Advanced Level – Test Analyst (CTAL-TA): Equivalence Partitioning, Boundary Value Analysis, Decision Tables, and Risk-Based Test Analysis — risk depth, domain, combinatorial, rules, scenarios, CRUD, and experience-based tests. Use when the user runs /boundary-and-risk-analysis or $boundary-and-risk-analysis, or asks how to cover functionality, which test technique to use, or what to test in a requirement, rule, field, or screen.
---

# Cover functionality

Source practice: **ISTQB Certified Tester Advanced Level – Test Analyst (CTAL-TA)** v4.0 (2025-05-02): Equivalence Partitioning, Boundary Value Analysis, Decision Tables, and Risk-Based Test Analysis.

## Oracle rules (anti-hallucination)

- Mark any input the test basis does not give (actor, data, limit, expected result) as `unknown`. Never fill it in from general knowledge.
- Quote every oracle verbatim from the test basis (analysis, plan, spec, or story), with its source. A case without a quotable oracle is not written.
- A result the basis does not state goes under **Evidence still needed**, with the proposed wording. It never counts as a pass or as coverage.

1. Testability, before any technique. Mark each statement as testable, or as a contradiction, a missing oracle, an undefined actor, or undefined data. Do not write a case for a statement that is not testable. The oracle is a sentence in the analysis. If the analysis never states the result, the statement is not testable. Put any proposed wording under Evidence still needed. It does not count as a pass.
2. Risk, before depth. For each item fill in who is harmed, how often, and why the depth follows. High depth is one value in each class the analysis names, and on, just inside, and just outside for every ordered boundary. Medium is that same set, with boundary points only on the harmed field. Low is one success and one failure a real user hits. Do not rate money, permission, or safety as Low. Those stay at high depth. Low never drops a refusal.
3. Pick one primary technique. Add a second only when the first cannot see the harm.

| Item                                          | Technique                       | High depth must be able to fail                                                                                                                       |
| --------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| A field or ordered domain                     | Domain                          | One value in each class the analysis names. Each ordered boundary as on, just inside, and just outside                                                |
| Fields that interact                          | Combinatorial                   | Pairwise. A full grid only at high depth, and only when the grid is small                                                                             |
| A rule with conditions and actions            | Decision table                  | Every column you can justify from the analysis. Name the combinations you left out                                                                    |
| A user flow                                   | Scenario                        | The main path, plus every alternate and exception the analysis lists. If it lists none, one alternate and one exception, and name the paths not found |
| States or a lifecycle                         | Hand off to `state-transitions` | That skill owns the transitions and the boundary points on ordered guards                                                                             |
| Create, read, update, delete                  | CRUD                            | Each verb with its own refusal, a missing record, a duplicate create, a second delete, and a stale update                                             |
| A huge input space                            | Random                          | A seed, a count, and an oracle                                                                                                                        |
| Many devices or real users                    | Crowd                           | A build id and a scope                                                                                                                                |
| No spec, or a suspected gap                   | Exploratory charter             | A time box and notes tied to the item                                                                                                                 |
| A relation is clearer than the expected value | Metamorphic                     | One relation that must hold                                                                                                                           |

4. When the item is a screen, control, or story a person must perceive or operate, open `accessibility-checks` for the barrier. The technique and the cases stay in this skill.
5. Write the condition, then the case: test-basis link, preconditions, input, oracle quoted from the analysis, priority.
6. Drop a case that traces to no item and no harm. Name the coverage you did not buy.
7. Hand the cases to `test-pyramid-layers` when the pyramid layer is still open.
