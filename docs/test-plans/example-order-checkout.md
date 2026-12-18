# Order checkout test plan (reference plan)

The reference plan: the format of Step C in `discover-test-scenarios`, filled in. `review-scenarios`
and the QA subagents read it, so it is protected: `setup:cleanup` never removes it and
`boilerplate:update` restores it. The feature is fictional: the test basis below is the only source
of truth, and anything it does not say is `unknown`. It shows the test-design pipeline
`boundary-and-risk-analysis` → `state-transitions` → `accessibility-checks` → `test-pyramid-layers`,
gated by `review-scenarios`.

## Scope and evidence

| Ref  | Statement (quoted verbatim)                                                                       | Source           |
| ---- | ------------------------------------------------------------------------------------------------- | ---------------- |
| TB-1 | "An order total of 50.00 or more ships free; below 50.00 shipping is 4.90."                       | Story, criterion |
| TB-2 | "The quantity of an item must be an integer from 1 to 10."                                        | Story, criterion |
| TB-3 | "An order is Draft, then Paid, then Shipped. A Paid order can be Cancelled before it is Shipped." | Story, criterion |
| TB-4 | "The Pay button reads 'Pay now'."                                                                 | Story, criterion |
| TB-5 | "While the payment is processing, the page shows 'Processing payment…'."                          | Story, criterion |

Unavailable sources: no frontend or backend repository was given, so every UI behaviour and every
service response below is an assumption. Unknown inputs: test user and credentials `unknown`;
payment sandbox `unknown`; currency rounding `unknown`; what happens at quantity 0 or 11 beyond
rejection `unknown`.

### Testability

| Ref  | Verdict                                                                              |
| ---- | ------------------------------------------------------------------------------------ |
| TB-1 | Testable (ordered boundary at 50.00)                                                 |
| TB-2 | Testable (ordered boundary at 1 and 10); the rejection message is not stated         |
| TB-3 | Testable as a state model; cancelling a Shipped order is not stated (missing oracle) |
| TB-4 | Testable (exact wording stated)                                                      |
| TB-5 | Testable (exact wording stated)                                                      |

### Risk and technique (`boundary-and-risk-analysis`)

| Item                   | Who is harmed and how                        | Depth | Technique           |
| ---------------------- | -------------------------------------------- | ----- | ------------------- |
| Shipping fee (TB-1)    | Customer overcharged; money, so never Low    | High  | Domain              |
| Quantity (TB-2)        | Wrong quantity ordered and charged; money    | High  | Domain              |
| Order lifecycle (TB-3) | Shipped or charged order in the wrong state  | High  | `state-transitions` |
| Pay wording (TB-4)     | Cosmetic, a real user still finds the button | Low   | Scenario            |

### State model (`state-transitions`)

Objective: the order lifecycle. Every element is linked to TB-3.

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Paid: pay
  Paid --> Shipped: ship
  Paid --> Cancelled: cancel (before Shipped)
```

Not covered: transition pairs and full paths; the model is small and each transition has its own
harm.

### Accessibility (`accessibility-checks`)

No `ACCESSIBILITY.md` exists, so no WCAG version or level is claimed.

## Reusable Entry Flow

Gap: no checkout spec or page object exists yet. Proposed setup, labelled as such:

1. Sign in through the shared auth state (no dependency on another test running first).
2. Proposed `CheckoutPage.goto()` with an order in Draft created through a data factory.
3. Arrival assertion: `getByRole('button', { name: 'Pay now' })` is visible (TB-4).

## Test data

| Data                                 | Source                                                       | Case IDs            |
| ------------------------------------ | ------------------------------------------------------------ | ------------------- |
| Test user and credentials            | `unknown`; read from env, never commit                       | All UI cases        |
| Orders totalling 49.99, 50.00, 50.01 | Proposed order factory in `src/data/`                        | BC-1 to BC-3        |
| Item quantities 0, 1, 10, 11, `1.5`  | Inline schema inputs                                         | BC-4 to BC-8        |
| Order in Draft, Paid and Shipped     | Proposed order factory; payment stubbed (OP-1)               | ST-1 to ST-5        |
| Payment response                     | `fulfillWithContract` with a Zod schema in `src/models/`     | ST-1 to ST-3, AY-3  |
| Cleanup                              | Orders created by `@destructive` cases are deleted afterward | ST-3 on shared data |

Uncontrollable dependency: the payment sandbox (`unknown`, OP-1).

## Scenario Matrix

| ID   | Scenario                           | Tags                           | Preconditions         | Action                  | Observable assertion                                       | Evidence or assumption                   | Automation status                  |
| ---- | ---------------------------------- | ------------------------------ | --------------------- | ----------------------- | ---------------------------------------------------------- | ---------------------------------------- | ---------------------------------- |
| BC-1 | Shipping just below free threshold | `@regression`                  | Order total 49.99     | Compute shipping        | Shipping is 4.90                                           | "below 50.00 shipping is 4.90" (TB-1)    | Planned, unit layer                |
| BC-2 | Shipping on free threshold         | `@regression`                  | Order total 50.00     | Compute shipping        | Shipping is free                                           | "50.00 or more ships free" (TB-1)        | Planned, unit layer                |
| BC-3 | Shipping just above threshold      | `@regression`                  | Order total 50.01     | Compute shipping        | Shipping is free                                           | "50.00 or more ships free" (TB-1)        | Planned, unit layer                |
| BC-4 | Quantity below range               | `@regression`                  | Item in order         | Validate quantity 0     | Schema rejects 0; message `unknown`                        | "an integer from 1 to 10" (TB-2)         | Planned (schema); message deferred |
| BC-5 | Quantity at lower bound            | `@regression`                  | Item in order         | Validate quantity 1     | Schema accepts 1                                           | "an integer from 1 to 10" (TB-2)         | Planned, schema layer              |
| BC-6 | Quantity at upper bound            | `@regression`                  | Item in order         | Validate quantity 10    | Schema accepts 10                                          | "an integer from 1 to 10" (TB-2)         | Planned, schema layer              |
| BC-7 | Quantity above range               | `@regression`                  | Item in order         | Validate quantity 11    | Schema rejects 11; message `unknown`                       | "an integer from 1 to 10" (TB-2)         | Planned (schema); message deferred |
| BC-8 | Quantity not an integer            | `@regression`                  | Item in order         | Validate quantity `1.5` | Schema rejects `1.5`; message `unknown`                    | "an integer" (TB-2)                      | Planned (schema); message deferred |
| ST-1 | Pay a Draft order                  | `@smoke`                       | Order in Draft        | Pay                     | Status reads Paid                                          | "Draft, then Paid" (TB-3)                | Planned with payment stub (OP-1)   |
| ST-2 | Ship a Paid order                  | `@smoke`                       | Order in Paid         | Ship                    | Status reads Shipped                                       | "then Shipped" (TB-3)                    | Planned with payment stub (OP-1)   |
| ST-3 | Cancel a Paid order                | `@regression` + `@destructive` | Order in Paid, shared | Cancel                  | Status reads Cancelled                                     | "can be Cancelled before it is Shipped"  | Planned with payment stub (OP-1)   |
| ST-4 | Ship a Draft order                 | `@regression`                  | Order in Draft        | Ship                    | Ship is refused; status stays Draft                        | "Draft, then Paid, then Shipped" (TB-3)  | Planned                            |
| ST-5 | Cancel a Shipped order             | `@regression`                  | Order in Shipped      | Cancel                  | `unknown`                                                  | Result not stated (TB-3)                 | Deferred: no oracle                |
| AY-1 | Pay control is reachable           | `@regression`                  | Order in Draft        | Tab to the Pay control  | `getByRole('button', { name: 'Pay now' })` has focus       | "The Pay button reads 'Pay now'." (TB-4) | Planned                            |
| AY-2 | Quantity field has a name          | `@regression`                  | Item in order         | Inspect the field       | Accessible name wording `unknown`                          | Basis states no words                    | Deferred: no oracle                |
| AY-3 | Processing state is announced      | `@regression`                  | Payment in progress   | Pay                     | Text "Processing payment…" is shown, not only an animation | TB-5                                     | Planned with payment stub (OP-1)   |
| AY-4 | Order status is text               | `@regression`                  | Order in each state   | Read the status         | The state name is text, not only a color                   | State names quoted from TB-3             | Planned                            |

Categories: happy paths (ST-1, ST-2), business-rule validation (BC-1 to BC-8, ST-4), error states
(BC-4, BC-7, BC-8). Permission boundaries do not apply: the basis names a single role.

### Layer placement (`test-pyramid-layers`)

| Condition                  | Layer                                                   | Why                                                                                   |
| -------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| BC-1 to BC-3 shipping fee  | `unit-tests/checkout/shipping.test.mjs`                 | Pure calculation, lowest layer that can fail; only if shown to be code, else unplaced |
| BC-4 to BC-8 quantity      | `src/models/checkout/order-item.schema.ts` (Zod schema) | Contract the service exposes; never loosen the schema to pass                         |
| ST-1, ST-2 happy journey   | `src/tests/ui/checkout/checkout.spec.ts`                | One end-to-end journey: Draft → Paid → Shipped                                        |
| ST-3, ST-4 cancel and skip | `src/tests/ui/checkout/checkout.spec.ts`                | Refusals and alternates, not on the pull-request path                                 |
| AY-1, AY-3, AY-4           | Same spec, asserted through the page object             | A display the basis says the user must read (TB-4, TB-5)                              |
| ST-5, AY-2                 | Unplaced                                                | Missing evidence                                                                      |

Each test carries exactly one suite tag; `@destructive` is added on top, never instead.

## Open points

| ID   | Open point                 | Blocks                        | Workaround                |
| ---- | -------------------------- | ----------------------------- | ------------------------- |
| OP-1 | Payment sandbox `unknown`  | ST-1 to ST-3, AY-3 end to end | Defer; run through a stub |
| OP-2 | Rejection message wording  | BC-4, BC-7, BC-8 messages     | Assert the schema only    |
| OP-3 | Cancelling a Shipped order | ST-5                          | Deferred                  |
| OP-4 | Quantity field name        | AY-2                          | Deferred                  |

### Evidence still needed

| Item                                         | Why it is not testable yet                         | Proposed wording (not a pass)               |
| -------------------------------------------- | -------------------------------------------------- | ------------------------------------------- |
| Rejection message for BC-4, 7, 8             | TB-2 states the range, not the message             | "Quantity must be an integer from 1 to 10." |
| Result of cancelling a Shipped order (ST-5)  | TB-3 only allows cancelling before Shipped         | "A Shipped order cannot be Cancelled."      |
| Accessible name of the quantity field (AY-2) | Basis states no words                              | "Quantity"                                  |
| Rounding of totals                           | `unknown` currency rule                            | None; ask the owner                         |
| Test user, credentials, sandbox              | `unknown`; read credentials from env, never commit | None                                        |

### Verdict (`review-scenarios`)

NEEDS ATTENTION. The plan follows the structure gate. Boundary cases, transitions and barrier checks
are written and placed. BC-4, BC-7, BC-8 messages, ST-5, AY-2 and OP-1 depend on the evidence above.
Only a READY verdict lets `autonomous-task` implement the plan.

Skipped: api, mobile, db, zap-passive, zap-active (out of scope)
Skills applied: discover-test-scenarios, boundary-and-risk-analysis, state-transitions, accessibility-checks, test-pyramid-layers, review-scenarios
