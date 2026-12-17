---
name: acceptance-criteria
description: Write acceptance criteria and acceptance tests for a story or requirement, and state the acceptance verdict, following ISTQB Certified Tester – Acceptance Testing (CT-AcT). Use when the user runs /acceptance-criteria or $acceptance-criteria, or asks for acceptance criteria, Gherkin, ATDD, BDD, UAT, OAT, or whether a build can be accepted.
---

# Acceptance criteria and acceptance tests

Source practice: **ISTQB Certified Tester – Acceptance Testing (CT-AcT)** 2019 (2019-05-03). Run this before `discover-test-scenarios`: the criteria it produces are the test basis of the plan. A business flow with paths goes to `state-transitions`. Coverage of one rule or field goes to `boundary-and-risk-analysis`.

## Oracle rules (anti-hallucination)

- A number, actor, rule, or expected result the story or its owner did not give is `unknown`. Never fill it in from general knowledge.
- A criterion you propose is a proposal until the story owner agrees. List it under "Evidence still needed".

## Steps

1. Check the story before writing criteria. It names an actor, a goal, and the value. A story without one of them is not ready. Say which part is missing.
2. Write each criterion as one statement that is true or false after the test, with a stable ID (`AC-1`, `AC-2`). It names the outcome, not the solution, and no screen element or selector. Where the story depends on time, count, size, or rate, the criterion carries the number.
3. Cover the qualities the story can violate, not only the function. Give each one a measure and a threshold. Hand a barrier to `accessibility-checks` and security to `security-tests`. Usability and performance have no skill here: list their criteria under "Evidence still needed" with the owner who will judge them.
4. Name the kind of acceptance. User acceptance runs business tasks with business users. Operational acceptance checks install, backup and restore, monitoring, and load, and runs with the operations team. Contract or regulation acceptance uses the clause as the test basis and keeps the evidence.
5. Give every criterion at least one test. In `docs/test-plans/<feature>.md`, map each `AC-n` to its sources under "Scope and evidence", and cite it in the "Evidence or assumption" column of each Scenario Matrix row. A criterion with no row is uncovered. A row with no criterion is outside the story. Say which.

| Form                           | Rule                                                                                                                                                                                                                                      |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gherkin                        | Given a state, When one user action, Then an outcome the criterion states. Name user actions, which become page-object Actions methods, not clicks or selectors. One When per scenario. Use an outline only when rows differ only in data |
| Business process with branches | Model it with `state-transitions`. Cover every path of the main flow and at least one path of each alternative                                                                                                                            |
| Business rule table            | Hand to `boundary-and-risk-analysis` as a decision table. Each column ties to a criterion                                                                                                                                                 |
| Exploratory session            | A charter with a goal, a time box, and the user type to play. It adds findings. It does not mark a criterion as passed                                                                                                                    |
| Beta feedback                  | Findings only. Beta use does not cover any criterion                                                                                                                                                                                      |

6. A failed test names the criterion it broke and the business path or rule it touches. Set priority from the business impact on that path, together with the story owner.
7. State one verdict, with the criteria not run listed beside it:
   - Accept as is.
   - Accept with reservations. Each open defect names its workaround, who was told, and any feature held back from rollout.
   - Reject until the named defects are fixed and retested.

A criterion that was not run is not passed. A green CI run passes only the criteria its specs cite. A defect that breaks a money, permission, or safety criterion means reject. Only the owner of that risk can override the rejection, in writing. Record the override under "Evidence still needed".
