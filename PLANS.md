# Phase A implementation plan

The binding derivative is SPEC.md. Keep all implementation in web-app. The initial scope review found no existing source to migrate or shared service to integrate. The user authorized the implementation sequence. Final visual acceptance belongs to the owner.

| Milestone | Files and dependencies | Verification gate |
|---|---|---|
| M1 Specification | Five v1.0 contracts → SPEC.md and this plan | Reconcile WEB-01–14, D-01–03 and U-01–11. Route matrix, role, states, exclusion and evidence requirements accounted for. |
| M2 Foundation | package/lock, src/app, src/lib/runtime.ts, workspace context, shell, UI primitives and CSS | Strict TS, guarded access, fail-closed config, session reset/expiry, localized shell, symptoms/priority never inferred. |
| M3 Clinical adapter and alerts | src/features/clinical, src/features/alerts, clinical tests; depends on shared runtime interface | Unit-test projection, raw inputs, task counts, scope and complete alert lifecycle, audit/idempotency/conflict. Verify real alert queue/detail interactions. |
| M4 Patient workspace and ward | src/features/patients, src/features/ward; depends on clinical interface | Enroll/edit/complete, filters, patient identity, ranges/charts/symptoms, all four tabs, red/stale, no results, missing/partial data. |
| M5 Care operations and access | src/features/operations; depends on runtime and clinical read interface | Video lifecycle, assignments/local preview, MYT scheduling/overlap/notes, report filters/export, staff administration, role restrictions and audit. |
| M6 Integration and polish | tests, evidence, README and derivative closeout; depends on M2–M5 | Execute lint, typecheck, unit/integration tests, release build, Playwright and axe. Inspect rendered screenshots and correct defects; record counts and known limitations. |

## Execution and review
Use focused regression tests before each domain implementation. Shared interfaces permit independent domain work. Test signed-out, assigned clinical, PI oversight, de-identified data manager, admin and sanitized support separately. Use scenario failure controls to distinguish retained results from failed initial reads and prevent writes on degraded state. Inspect direct-route access and model projection at the data boundary. Review each derivative against AGENTS §3–5, PROJECT_CONTEXT §3–7, DESIGN §2–13, DATA_CONTRACTS §1–5 and VALIDATION §2–5 before coding. This review has been performed: unresolved items only constrain the live integration and owner visual gate.

## Evidence ledger
M1 reviewed. M2–M6 execution evidence will be recorded below and in README. No repository VCS metadata was present for commit-based milestones.

- M2: runtime focused suite passed 4 tests. Shell, routes and package scripts are present. Browser integration remains in M6.
- M3: clinical adapter focused suite passed 9 tests. Queue, detail and action dialogs wired. Browser lifecycle and audit evidence remains in M6.
- M4: patient observation focused suite passed 2 tests. Ward, registry and patient tabs are wired. Care integration is part of M5 and full browser evidence remains in M6.
- M5: care service focused suite passed 8 tests. Consultation agenda, patient care, report/export and staff screens added. Integration typecheck identified two wiring defects to resolve before M6.

### Final verification · 7 December 2026 MYT

Environment used Node.js 20.18.0, npm 10.8.2, Next.js 16.5.0, Vitest 3.2.7 and Playwright 1.65.2 with local Google Chrome. The v1.0 component contracts and existing SPEC remain the acceptance baseline.

| Command | Result |
|---|---|
| npm run lint | Passed, exit 0 |
| npm run typecheck | Passed, exit 0 |
| npm test | 23 passed across runtime (4), clinical (9), patient (2) and operations (8). Zero failures or skips. |
| npm run build | Passed, exit 0. App Router workspace served dynamically. |
| npm run test:e2e | 8 passed against optimized local build. Zero failures or skips. |
| npm audit --omit=dev | Registry reported zero known production-dependency vulnerabilities. |

| Requirements | Verified implementation evidence |
|---|---|
| WEB-01, WEB-11 | Runtime rejects patient and disabled modes. Browser exercises synthetic sign-in, expiry, restricted direct navigation, language switch, administrator role updates and audit. |
| WEB-02, WEB-03 | Ward priority filtering preserves stale urgent episodes. Browser enrollment appears as unknown in the ward. Adapter exercises scoped access, duplicate registration and blocking completion while alerts remain open. |
| WEB-04, WEB-05, WEB-07 | Observation window and gap logic, explicit measurement types and task denominators exercised in focused suites. Browser exercises time windows, simulated AI detail and silent patient overview. |
| WEB-06, WEB-14 | Browser confirms independent alert review, acknowledgement, action, escalation and resolution against the named patient, with retained Red priority and displayed audit trail. Domain suite checks resource identity, scoped access, original trigger, version and idempotency. |
| WEB-08, WEB-09 | Browser previews a local synthetic draft, assigns a published video and books an MYT appointment. Adapter checks file limits, publication/archive history, assignment eligibility, time conversion, overlaps and appointment mutations. |
| WEB-10 | Browser confirms report export. Adapter checks scoped aggregates, export audit and role restrictions. |
| WEB-12, WEB-13 | Browser exercises keyboard menu open, Escape and focus return, locale switch, degraded refresh and recovery. Automated axe scans passed on sampled ward, patient, rehabilitation, consultation and report views. Patient triage through agenda produced no external HTTP requests. |

M5 integrated successfully. M6 executed the supported Phase A checks. Browser review captured ward at 1440×900, 1280×800, 1024×768 and 375px. Desktop evidence covers login, patient overview and observations, alert detail, rehabilitation, consultations, reports and administration. Tablet and 375px reflow checks cover the patient overview and care-operation pages. Rendered review corrected clipped chart labels, added a report legend and ensured keyboard access to horizontally scrolling report tables. See the screenshot index in README.

Acceptance status remains pending owner visual review. Browser checks used installed Chrome and sample representative English and Bahasa Malaysia interactions. No comprehensive screen-reader walkthrough, formal translation review or WCAG certification is claimed. Future asynchronous clinical reads require wrong-patient race verification on real integration. The Playwright launcher emitted an environment-color warning with no test impact. All live clinical, backend and infrastructure gates remain governed by PROJECT_CONTEXT U-01–U-11 and VALIDATION §6.

### Visual refinement · 7 December 2026 MYT

Updated the shared navigation, selected states, ward count strip, search field and priority badges. Inspected the refreshed desktop and mobile ward screenshots. The production build, lint, 23 unit/integration tests and eight browser tests passed. The browser suite regenerated the screenshots in evidence/.

### Application-wide design pass

Applied a shared palette, locally bundled display typography and consistent navigation across the clinical workspace. Added original decorative knee-model artwork to sign-in and a desktop ward attention list linked to existing alert records. Updated the patient context header, alert audit timeline, consultation date groups, video library, report summaries, staff identities, settings and dialogs. Reviewed refreshed desktop and mobile browser evidence. Production build, typecheck, lint, 23 unit/integration tests and eight browser tests passed. Owner and clinician visual feedback remains pending.
Quick Find and ward patient preview verified. All 10 browser and 23 unit/integration tests passed, including keyboard navigation, role scoping, focus return, mobile preview and automated accessibility checks.

Increased shared body text to 16px at default browser size and scaled small labels across clinical views. Added hover feedback on controls and directional icon movement with reduced-motion support. Inspected the desktop ward screenshot. Production build, lint, 23 unit/integration tests and 11 browser tests passed, including hover, reduced motion, focus return and responsive layouts.
