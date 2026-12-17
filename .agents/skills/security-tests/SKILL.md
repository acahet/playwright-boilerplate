---
name: security-tests
description: Plan, design, and report security tests for a system the team owns — assets, threats, authentication, authorization, sessions, input handling, cryptography, configuration, dependencies, and logging — following ISTQB Security Test Engineer and Advanced Security Tester. Use when the user runs /security-tests or $security-tests, or asks for security test cases, a security test plan, authorization or session tests, or how to report or close a vulnerability. It does not write exploits or attack tooling.
---

# Security tests

Source practice: **ISTQB Security Test Engineer** v1.0.1 (2025-01-31) and **ISTQB Advanced Level Security Tester** (2016). Choose the layer with `test-pyramid-layers`. Scanner setup is `setup-zap-passive`; this skill decides what the tests must show.

## Oracle rules (anti-hallucination)

- Trace every test to a security requirement, a threat-model entry, a regulation clause, a named standard level, or a past incident. A standard named as the target is an oracle only for what it states.
- A row below applies only where the basis or a named standard requires it. Otherwise list it under "Evidence still needed". Never invent a policy value, such as a lockout count or a key length.

## Steps

1. Confirm permission first. The system owner names the scope, the environment, the time window, and the accounts. Without that, stop at design and static review. Do not run an intrusive test, or the active ZAP layer, in production without the owner's approval and a way back.
2. List the assets and what each needs: confidentiality, integrity, availability. That need sets the depth.
3. Name the vulnerability class and the refusal expected. Do not write payloads or exploitation steps.

| Mechanism          | A test must be able to fail when                                                                                                                                                                                                   |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication     | A default or weak credential is accepted, repeated failures are not throttled as stated, the message or timing reveals whether an account exists, a second factor can be skipped, or a reset token works twice or after it expires |
| Authorization      | User A reads user B's record by changing an id, or a user reaches an admin action. The server must refuse. A hidden button is not a control. Test each role against each protected action                                          |
| Session            | The session id does not change at login, or survives logout or timeout. Cookie flags are missing                                                                                                                                   |
| Input and output   | An input channel accepts an injection class the basis names, or an error shows a stack trace, a query, or another user's data                                                                                                      |
| Cryptography       | A protocol, cipher, or key length is below policy, or a secret appears in code, logs, URLs, or test fixtures                                                                                                                       |
| Configuration      | A port, service, debug mode, or default account is open beyond what the basis needs, or a security header is missing                                                                                                               |
| Dependencies       | A component has a known vulnerability with a fixed version available, or there is no bill of materials                                                                                                                             |
| Identity lifecycle | A new user gets more than the role's rights, someone who changes role keeps old rights, or someone who leaves is not disabled                                                                                                      |
| Logging            | A security event is not logged with who and when, a log holds a secret, or an alert reaches no one                                                                                                                                 |

4. Use both kinds of evidence. Static: review the requirements and design, analyze the code and configuration, and check dependencies early (`npm audit` for this repository's own packages). Dynamic: scan the running build in a test environment that matches production. A penetration test is done by an authorized specialist.
5. Place the work by level: input handling and the use of cryptography at component level, trust boundaries and tokens between services at integration level, and abuse cases from the threat model at system and acceptance level.
6. Agree acceptance criteria before testing: techniques, coverage, and the threshold that blocks release, for example no open finding rated high or above. Record them with `acceptance-criteria`.
7. Treat the report as confidential. Each finding gives the environment, preconditions, data, steps, expected and actual result, and the property it broke. Merge cases that show the same vulnerability into one finding. Do not paste secrets, tokens, or personal data into the report, a PR, or `docs/troubleshooting.md`.
8. The owner decides one of these: stop, run with added monitoring, or fix in a named release. Hiding the issue (blocking traffic, a virtual patch, switching a feature off) needs a confirmation test. A fix needs a confirmation test and regression.

## In this repository

- **Authorization and session rows** are Playwright tests. Assert the refusal at the API with `request` (status and body, through a Zod schema when the layer exists), not only that a button is hidden. `auth.ui.setup.ts` saves one session per browser; a role matrix needs one setup and one storage state per role. Add them before writing the tests, and keep credentials in environment configuration, never in fixtures.
- **ZAP layers.** When `config/zap/` exists, passive alerts cover headers, cookie flags, and information leaks on the traffic the specs drive. A clean ZAP run covers only its rules and only the pages the specs visited. It cannot see business logic or authorization between roles; name both under "Not checked".
- **Tags.** A test that changes shared data, locks an account, or rotates a credential is `@destructive`.

A passed suite does not prove a class of vulnerability is absent. Say what was not tested.
