# OrthoVIBE clinician web app — VALIDATION.md

Version 1.0 | 2026-12-06 | Proposed verification and acceptance contract

## 1. Release gates and scope
Phase A = synthetic interactive development app. Acceptance requires actual execution, test evidence and owner visual review; not clinical validation. Phase B = approved backend integration with real security and interoperability testing, still not authorization for clinical use. Phase C = clinical, usability, governance, regulatory and deployment approval. Do not merge gates or label Phase A as production-ready. Open issues in PROJECT_CONTEXT.md are clinical/live blockers, not blockers to implementing safe mock UI. If mock behavior cannot be tested without guessing clinical policy, use explicit supplied fixture states and document the boundary.

## 2. Functional traceability / minimum acceptance cases
Codex derives more detailed test IDs in SPEC.md and reports pass/fail/skip/not applicable with commands and evidence. The following are minimum actual behaviors, not existence checks.

| Requirement | Minimum acceptance evidence |
|---|---|
| WEB-01 | Demo sign-in/logout, protected routes, expired session and unauthorized direct route, role switch synthetic-only, patient role rejected on clinician UI; test no mock fallback in live configuration. |
| WEB-02 | Ward count reconciliation and filters/sort/search; priority/freshness shown distinctly; Red + stale retained; unknown not Green; patient links work. Empty/error states distinct. |
| WEB-03 | Directory search and archive filters; enroll valid synthetic episode and see it in ward; duplicate or invalid input rejected; authorized edit, completion blocked if open alerts per demo rule; no hard delete. |
| WEB-04 | Patient header identity consistent; observation range changes actual chart/table; BP pair/units/timestamps correct; null/invalid, symptoms false vs missing, unavailable baseline/RR, irregular times and gaps shown honestly. |
| WEB-05 | Separate rule and AI alert sources; simulated active 24-hour probability/SHAP with model info and no causal claims; silent/unavailable mode no numeric score/SHAP anywhere (including DTO, accessible tree and export); AI-only never Red, no frontend clinical scoring; existing Red persists regardless of AI. |
| WEB-06 | Complete mock review flow acknowledge → record action → escalate → resolve; confirmation, required note/outcome and permission; separate multiple alert IDs; timestamps, audit, version changes; duplicate clicks, failed mutation, conflict and refresh; no auto-resolution/de-escalation; row/aggregate updates only on confirmed result. |
| WEB-07 | Completed/eligible fractions reconcile to mock records, zero/unknown denominators distinct; upcoming/cancelled per fixture policy; late/missed/unknown distinct; no fixed 21/42/56 schedule calculation, no viewing=completion assumption. |
| WEB-08 | Add/edit/preview/publish/assign synthetic instructional video; invalid file rejected; no network upload; archive preserves historical assignments and blocks new assignment; no patient upload interface; local URL revoked on cleanup. |
| WEB-09 | Create/reschedule/cancel/complete synthetic appointments with MYT dates; invalid interval rejected; no-show state; join unavailable unless safe approved mock; no real call or notification. |
| WEB-10 | Scope/filter report and reconcile counts; distinguish activity and clinical outcomes; explicit denominator/definitions; export authorized de-identified synthetic CSV, audit; export denied for unauthorized roles; no invented metrics. |
| WEB-11 | Role-specific navigation, staff admin mock updates with audit, no self-elevation, technical support sees sanitized status only; unauthorized direct access denied; language/logout works. |
| WEB-12 | Entire visible chrome, forms, status/error text and accessible names available EN/BM; keyboard-only walkthrough; axe or equivalent checks; manual focus and chart alternatives; contrast and zoom/reflow at intended widths. |
| WEB-13 | Test loading, empty/no results, failed refresh, stale, partial, missing and recovery; last successful timestamp retained; no failed fetch shown as healthy; no phantom success; no secret data in errors. |
| WEB-14 | All relevant mock mutation events have resource, actor, time, action; original observation/alert trigger preserved; no identifiers/PHI or secrets in logs, public assets, repo, persistent browser cache; simulated AI flag and global demo banner. |

## 3. Critical hazard-oriented scenarios
| Hazard | Required mitigation / check |
|---|---|
| Wrong-patient action | Verify patient ID in header/dialog/action payload; switch patient while fetch pending, ensure stale response cannot populate new context; no mutation to wrong resource. |
| Missed urgent alert | Urgent accessible and readable even if old/stale; queue failure banner not reassuring empty; active acknowledged alerts remain visible; filters visibly applied. |
| False reassurance | Missing measurement or model unavailable not Green; don't interpolate missing values or infer diagnosis; no auto-close on new readings. |
| Silent AI leakage | Simulated active fixture only in demo; silent/unavailable payload stripped and UI/export omission; cache/mode changes remove old visible prediction. |
| Unauthorized disclosure | Test direct routes and operations, not just hidden buttons; mock demo security cannot be represented as real; live access enforced on server. |
| Duplicate or lost clinical action | Idempotency/version, pending state, failed/conflict feedback, no optimistic success, audit only confirmed action. |
| Incorrect clock or schedule | UTC round trip, MYT rendering, explicit dueAt, no frontend clinical timing assumptions; display unavailable if timing policy missing. |
| Misleading study metrics | Trace counts/denominators; distinguish synthetic from observed; no model performance claims or clinical efficacy. |
| Network and stale data | Preserve prior data only with conspicuous freshness marker, retry/backoff, no fallback to fabricated records; no clinical inference. |
| Rehab or appointment overreach | No patient video upload or auto exercise advice; no unapproved provider/notifications; completion provenance explicit. |

## 4. Engineering verification
- Discover current scripts; ensure equivalents for `lint`, `typecheck` (e.g. `tsc --noEmit`), unit/integration tests, browser e2e and production build. Prefer existing test runner; otherwise Vitest/React Testing Library + Playwright are proposed. Record exact commands, tool versions, counts and results. Do not fabricate passing results if environment lacks browsers/dependencies; report failure and what was actually run.
- Contract tests: runtime validation rejects bad units/types/probabilities/unsupported states, nulls are safe, role scopes and ID/version checks, silent-mode projection, mutation consistency, deterministic fixtures. Check time formatting and report calculations. Test mocked errors and rapid navigation/race conditions.
- E2E core flow: sign in as demo nurse → ward filter urgent → open patient → inspect readings/trends → open rule alert → acknowledge/document/escalate/resolve → verify audit/history and counts → assign published video → schedule consultation → authorized report/export. Separate forbidden-role, silent-mode, stale-data and failure cases.
- Verify no external requests except explicitly authorized local development dependencies/assets, no actual backend or storage calls in synthetic run; verify no secret/PHI in build artifacts or git diff. Use strict TypeScript, accessible components, dependency lockfile and no unexplained warnings. Document deferred vulnerabilities/known issues, not blanket claims.
- Run actual local browser screenshots per DESIGN.md, inspect them, correct overflow and visual hierarchy. Include screenshot paths and demo label. Manual visual review: 1440×900/1280×800/1024×768 and 375 fallback, keyboard tab sequence, dialog focus, screen-reader labels, status contrast. No fake screenshot evidence or only screenshot-based implementation.

## 5. Phase A milestones (Codex converts to PLANS.md)
1. Repository audit / derived spec: verify current framework and contracts; map routes, requirements, mock data and tests; record conflicts; do not touch unrelated components. Owner approves governing docs before implementation.
2. Foundation: app shell, routes, tokens/i18n, service facade, synthetic seed and session roles; loading/error/access states; baseline lint/typecheck/build.
3. Core clinical vertical slice: ward + patient registry/detail + observations + alert queue/action/audit; integrate mock states and critical hazard tests. Demonstrate end-to-end.
4. Care operations: instructional video catalogue/assignment + adherence + consultation management; no external service; test permissions and mutations.
5. Reports, admin, settings: real fixture-derived outputs and authorized export, role boundaries, localization.
6. Final verification: run all commands, e2e, screenshots, polish/accessibility; update SPEC/PLANS/README and handoff. Owner reviews and either accepts/revises Phase A. No Phase B work unless authorized.

## 6. Phase B/C readiness (deferred, not optional for clinical use)
- Confirm clinical rule engine and thresholds, monitoring schedule, coverage/on-call/escalation policy, eligibility/consent, user role permissions, patient-device scope, study outcome/adherence definitions. Reconcile approved shared API/auth contracts with this proposal. Validate signed-off backend rule test cases (S1 requires 100% pass), integration and audit integrity, data ownership/retention, patient instructions and notifications; no JS fallback scoring.
- Enforce real MFA, session inactivity timeout/re-auth, RBAC/least privilege, tenant/team scope, secure cookies/tokens, TLS 1.3, AES-256 at rest, private video access, tamper-evident server audit, encryption/backup/restore, disaster recovery, privacy/penetration review, no live EMR. Test unauthorized direct requests, cache/no-store behavior, CSRF/XSS/injection, signed link expiry and logs. Confirm approved cloud provider and UKM governance. These are system controls across components, not achieved by a frontend alone.
- Validate end-to-end mobile → backend → rules/AI → alert → clinician review (including outage/fallback), latency <5 min and other proposal criteria with measured evidence; uptime ≥95%, data loss <5%. Clinical response/adherence measures per approved protocol. AI silent until required validation/go-live criteria and authorization; no model update during monitoring without required approval. Verify model version, provenance and mode changes at service boundary.
- Conduct clinician task walkthrough (proposal: 5 nurses, 3 surgeons, urgent/missed/out-of-hours scenarios) and six healthy-volunteer usability phase, WCAG 2.1 AA and EN/BM clinical translation review, documented usability/risk fixes, SUS target ≥70. Research study and regulatory/ethics/PI/DSMB approvals and safety documentation before real patient enrollment. No claim of clinical safety, non-inferiority, MDA registration or regulatory compliance until evidenced.

## 7. Final Codex report template
- Scope implemented / not implemented; approved governing file versions.
- Requirement IDs and test IDs: pass/fail/skip/not applicable with reason.
- Actual setup, lint, typecheck, test, e2e, build and run commands with exit status.
- Screenshots and visual review notes; synthetic scenario evidence.
- File changes, dependency additions, known defects, security limitations, deferred integration, unresolved decisions (U-IDs).
- Explicit statement: Phase A synthetic development build only; no authorization for real patient data or clinical deployment. Owner acceptance status pending until reviewed.
