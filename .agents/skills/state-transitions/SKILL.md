---
name: state-transitions
description: Derive tests from a behavior model (state or workflow), following ISTQB Certified Tester – Model-Based Testing (CT-MBT) and CTAL-TA State Transition Testing. Use when the user runs /state-transitions or $state-transitions, or asks for model-based tests, a state model, a workflow model, or tests generated from a diagram.
---

# Model-based tests

Source practice: **ISTQB Certified Tester – Model-Based Testing (CT-MBT)** v1.1 (2024-02-23) and **CTAL-TA State Transition Testing**. For a field, a rule, or CRUD with no lifecycle, use `boundary-and-risk-analysis` instead.

1. Name one test objective. One objective, one model.
2. Draw a workflow (activities and decisions) or a state model (states, transitions, guards). Use Mermaid or an explicit list. Model the behavior, not the code and not the screen layout.
3. Link every tested element to a requirement. An unlinked path is a missing requirement or scope creep. Say which.
4. Before generating, check that the notation is valid, the paths match the test basis, and the model is small enough to review. Split by objective if it is not.
5. Choose coverage. Cover every allowed transition the model contains. Cover every forbidden transition the basis names, and at least one when it names none. On every ordered guard, use on, just inside, and just outside, not one sample from the class. Name any path the basis lists that you did not cover. Add transition pairs or full paths only with a reason. Full paths explode.
6. Use union when each criterion covers a different harm, so those cases are all kept. Use intersection only when every criterion must hold on the same case and the goal is a smaller suite.
7. Cases come out high level. List the adaptation still needed: concrete data, interface, environment, oracle.
8. On a change, edit the model and generate again. The model is the master.
