# Order checkout test plan (worked example)

A worked example of the reasoning in the test-design pipeline, not the plan format: a drafted plan
uses the sections and Scenario Matrix of Step C in `discover-test-scenarios`, and a project may delete
this file. The pipeline is `boundary-and-risk-analysis` → `state-transitions` → `accessibility-checks` → `test-pyramid-layers`, gated by
`review-scenarios`. The feature is fictional: the test basis below is the only source of truth, and
anything it does not say is `unknown`.

## Test Basis

| Ref  | Statement (quoted verbatim)                                                                       |
| ---- | ------------------------------------------------------------------------------------------------- |
| TB-1 | "An order total of 50.00 or more ships free; below 50.00 shipping is 4.90."                       |
| TB-2 | "The quantity of an item must be an integer from 1 to 10."                                        |
| TB-3 | "An order is Draft, then Paid, then Shipped. A Paid order can be Cancelled before it is Shipped." |
| TB-4 | "The Pay button reads 'Pay now'."                                                                 |
| TB-5 | "While the payment is processing, the page shows 'Processing payment…'."                          |

Unknown inputs: test user and credentials `unknown`; payment sandbox `unknown`; currency rounding
`unknown`; what happens at quantity 0 or 11 beyond rejection `unknown`.

## Testability

| Ref  | Verdict                                                                              |
| ---- | ------------------------------------------------------------------------------------ |
| TB-1 | Testable (ordered boundary at 50.00)                                                 |
| TB-2 | Testable (ordered boundary at 1 and 10); the rejection message is not stated         |
| TB-3 | Testable as a state model; cancelling a Shipped order is not stated (missing oracle) |
| TB-4 | Testable (exact wording stated)                                                      |
| TB-5 | Testable (exact wording stated)                                                      |

## Risk and technique (`boundary-and-risk-analysis`)

| Item                   | Who is harmed and how                        | Depth | Technique           |
| ---------------------- | -------------------------------------------- | ----- | ------------------- |
| Shipping fee (TB-1)    | Customer overcharged; money, so never Low    | High  | Domain              |
| Quantity (TB-2)        | Wrong quantity ordered and charged; money    | High  | Domain              |
| Order lifecycle (TB-3) | Shipped or charged order in the wrong state  | High  | `state-transitions` |
| Pay wording (TB-4)     | Cosmetic, a real user still finds the button | Low   | Scenario            |

### Boundary cases

| ID   | Item     | Point        | Input | Oracle (quoted)                                               |
| ---- | -------- | ------------ | ----- | ------------------------------------------------------------- |
| BC-1 | Shipping | just outside | 49.99 | "below 50.00 shipping is 4.90" (TB-1)                         |
| BC-2 | Shipping | on           | 50.00 | "50.00 or more ships free" (TB-1)                             |
| BC-3 | Shipping | just inside  | 50.01 | "50.00 or more ships free" (TB-1)                             |
| BC-4 | Quantity | just outside | 0     | "an integer from 1 to 10" (TB-2): rejected; message `unknown` |
| BC-5 | Quantity | on           | 1     | "an integer from 1 to 10" (TB-2): accepted                    |
| BC-6 | Quantity | on           | 10    | "an integer from 1 to 10" (TB-2): accepted                    |
| BC-7 | Quantity | just outside | 11    | "an integer from 1 to 10" (TB-2): rejected; message `unknown` |
| BC-8 | Quantity | class        | `1.5` | "an integer" (TB-2): rejected; message `unknown`              |

## State model (`state-transitions`)

Objective: the order lifecycle. Every element is linked to TB-3.

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Paid: pay
  Paid --> Shipped: ship
  Paid --> Cancelled: cancel (before Shipped)
```

| ID   | Transition          | Kind      | Oracle (quoted)                              |
| ---- | ------------------- | --------- | -------------------------------------------- |
| ST-1 | Draft → Paid        | allowed   | "Draft, then Paid" (TB-3)                    |
| ST-2 | Paid → Shipped      | allowed   | "then Shipped" (TB-3)                        |
| ST-3 | Paid → Cancelled    | allowed   | "can be Cancelled before it is Shipped"      |
| ST-4 | Draft → Shipped     | forbidden | "Draft, then Paid, then Shipped" (TB-3)      |
| ST-5 | Shipped → Cancelled | forbidden | Result not stated: see Evidence still needed |

Not covered: transition pairs and full paths; the model is small and each transition has its own
harm.

## Accessibility barrier checks (`accessibility-checks`)

No `ACCESSIBILITY.md` exists, so no WCAG version or level is claimed.

| ID   | Surface        | Check                                                                       | Oracle                                         |
| ---- | -------------- | --------------------------------------------------------------------------- | ---------------------------------------------- |
| AY-1 | Pay control    | `getByRole('button', { name: 'Pay now' })` exists and is keyboard reachable | "The Pay button reads 'Pay now'." (TB-4)       |
| AY-2 | Quantity field | Has an accessible name; wording of the name `unknown`                       | Wording goes under Evidence still needed       |
| AY-3 | Loading        | The wait has text and is announced, not only an animation                   | "the page shows 'Processing payment…'." (TB-5) |
| AY-4 | Order status   | The state (Draft, Paid, Shipped) is text, not only a color                  | State names quoted from TB-3                   |

## Layer Placement (`test-pyramid-layers`)

| Condition                  | Layer                                                   | Tag                            | Why                                                                                   |
| -------------------------- | ------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------- |
| BC-1 to BC-3 shipping fee  | `unit-tests/checkout/shipping.test.mjs`                 | none (`npm run test:unit`)     | Pure calculation, lowest layer that can fail; only if shown to be code, else unplaced |
| BC-4 to BC-8 quantity      | `src/models/checkout/order-item.schema.ts` (Zod schema) | none                           | Contract the service exposes; never loosen the schema to pass                         |
| ST-1, ST-2 happy journey   | `src/tests/ui/checkout/checkout.spec.ts`                | `@smoke`                       | One end-to-end journey: Draft → Paid → Shipped                                        |
| ST-3, ST-4 cancel and skip | `src/tests/ui/checkout/checkout.spec.ts`                | `@regression`                  | Refusals and alternates, not on the pull-request path                                 |
| ST-3 on shared data        | `src/tests/ui/checkout/checkout.spec.ts`                | `@regression` + `@destructive` | Changes shared order data                                                             |
| AY-1, AY-3, AY-4           | Same spec, asserted through the page object             | `@regression`                  | A display the basis says the user must read (TB-4, TB-5)                              |
| ST-5                       | Unplaced                                                | n/a                            | Missing evidence: result of cancelling a Shipped order                                |

Each test carries exactly one suite tag; `@destructive` is added on top, never instead.

## Open points

| ID   | Open point                | Blocks                  | Workaround                |
| ---- | ------------------------- | ----------------------- | ------------------------- |
| OP-1 | Payment sandbox `unknown` | ST-1 to ST-3 end to end | Defer; run through a stub |

## Evidence still needed

| Item                                         | Why it is not testable yet                         | Proposed wording (not a pass)               |
| -------------------------------------------- | -------------------------------------------------- | ------------------------------------------- |
| Rejection message for BC-4, 7, 8             | TB-2 states the range, not the message             | "Quantity must be an integer from 1 to 10." |
| Result of cancelling a Shipped order (ST-5)  | TB-3 only allows cancelling before Shipped         | "A Shipped order cannot be Cancelled."      |
| Accessible name of the quantity field (AY-2) | Basis states no words                              | "Quantity"                                  |
| Rounding of totals                           | `unknown` currency rule                            | None; ask the owner                         |
| Test user, credentials, sandbox              | `unknown`; read credentials from env, never commit | None                                        |

## Verdict (`review-scenarios`)

NEEDS ATTENTION. Boundary cases, transitions and barrier checks are written and placed. BC-4, BC-7,
BC-8 messages, ST-5, AY-2 and OP-1 depend on the evidence above. Only a READY verdict lets
`autonomous-task` implement the plan.
