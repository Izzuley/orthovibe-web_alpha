# OrthoVIBE clinician web app — AGENTS.md

Version: 1.0 | 2026-12-06 | Component: `web-app/`
Status: proposed governing contract for project-owner review. The first Codex assignment may implement the synthetic-data development build after the owner accepts these files. No authorization for clinical deployment is implied.

## 1. Mission and scope
Build a polished, working clinician-facing virtual ward application for postoperative day-care ACL reconstruction monitoring. Use Next.js + TypeScript, Tailwind CSS and shadcn/ui. FastAPI is the shared backend; MySQL, AI inference, clinical decisions and storage belong outside this frontend. Work inside `web-app/` unless the owner explicitly authorizes another component. Do not copy notebook-specific SDD rules into web engineering.

## 2. Mandatory reading order and authority
1. Read applicable root/ancestor `AGENTS.md`, project architecture and shared contracts if present. Inspect the existing repository before modifying it.
2. Read this file, `PROJECT_CONTEXT.md`, `DESIGN.md`, `DATA_CONTRACTS.md`, `VALIDATION.md`, then existing `SPEC.md`, `PLANS.md` and source/reference files as needed.
3. `PROJECT_CONTEXT.md` defines domain intent, explicit overrides, scope and open decisions; `DESIGN.md` defines UX; `DATA_CONTRACTS.md` defines proposed frontend boundaries; `VALIDATION.md` defines evidence and safety gates. Root requirements constrain all components. Source documents are evidence, not independent permission to override later accepted product decisions. If an approved shared contract conflicts with a local proposed contract, report it and reconcile with the owner before changing affected behavior. Do not silently resolve clinical conflicts.
4. `SPEC.md` and `PLANS.md` are Codex-maintained derivatives. Never rewrite governing files, move sources, or change acceptance criteria to make work pass without authorization. Do not treat a historical recap as more authoritative than an explicit subsequent decision or directly inspected source. In `PROJECT_CONTEXT.md`, distinguish source (S), later decision (D), engineering proposal (E), unresolved (U).

## 3. Execution contract
- Initial mission: implement Phase A, a fully navigable, interactive **synthetic-data clinician development build**, not a static screenshot or production system. Use synthetic fixtures only, including realistic clinical timelines and failure states; no real patients, credentials, real notifications or external uploads.
- Inspect existing framework, lockfile, tooling, source tree and parent instructions. Preserve working code and unrelated components. If new, scaffold Next.js App Router with strict TypeScript, Tailwind and shadcn/ui; prefer existing package manager or npm if none. Recharts is the proposed default; reuse an existing suitable chart library rather than install two. Use maintained dependencies compatible with existing versions; lock dependencies; document exact setup.
- Before edits, derive `SPEC.md` with requirement IDs, page/route matrix, service contracts, state transitions, accessibility/i18n behavior, fixture scenarios, tests and exclusions. Derive `PLANS.md` with small milestones, dependencies, tests, changed files, gates and remaining risks. Surface real conflicts and missing prerequisites. Owner review of the proposed governing package is the initial scope approval; after approval, routine engineering decisions within Phase A may proceed without repeated confirmation. Stop for material scope/clinical changes, or if existing instructions require additional review.
- Implement vertical slices, not an enormous one-shot code dump. Build navigation, data adapters, core patient/alert workflows, other pages, error states and automated tests. Preserve the same mock/service interface for later live adapter. Avoid fake successes, dead buttons, placeholders for required flows, hardcoded patient counts and nonfunctional controls. Deferred actions must explicitly say unavailable, not appear operational.
- A minimal demo role switch is allowed only in synthetic mode, labelled as such, and must never be accessible from a clinical build. Mock authentication is not security. Keep mock mode fail-closed; never silently fall back to mocks after a live request failure. No live connection or clinical mode activation without owner approval and shared contracts.
- Clinical status, alert decisions, timing policy, escalation, model visibility and authorization are backend authorities. Do not implement clinical scoring in JavaScript. No automatic diagnosis, treatment suggestion, alert closure, or inferred clinical improvement. Unknown/missing/stale data is not Green. Acknowledge is not resolve. Layer 2 may at most escalate Green to Yellow under the agreed architecture, never trigger Red alone or downgrade a safety alert; when silent/unavailable, never display real scores or explanations or use them for prioritization.
- Do not send PHI or credentials to third-party analytics, AI, logs or frontend telemetry. No patient data in git, browser persistent storage, URLs containing identifiers beyond approved opaque IDs, screenshots, or test snapshots. Use only authorized de-identified/synthetic inputs; safe configuration via env.example; no secrets in client bundle. No clinical use until security, clinical and regulatory gates pass.
- Use semantic accessible HTML, keyboard interactions, status text plus color, responsive layouts, and English/Bahasa Malaysia dictionaries. Prioritize clinical usability and visual quality equally; never copy Luscii's appearance. Respect `DESIGN.md` and do not insert generic dashboards or speculative features.

## 4. Suggested code layout (adapt existing conventions)
```text
web-app/
  AGENTS.md PROJECT_CONTEXT.md DESIGN.md DATA_CONTRACTS.md VALIDATION.md
  SPEC.md PLANS.md README.md
  src/app/                   # App Router pages and layouts
  src/components/ui/         # reusable primitives
  src/components/shell/      # navigation, environment indicator
  src/features/              # ward, patients, alerts, rehab, consultations, reports, admin
  src/lib/                   # contracts, auth facade, formatting, config, i18n
  src/services/              # interface, mock adapter, future live adapter
  src/mocks/                 # deterministic synthetic fixtures, scenario controls
  tests/                     # unit/integration/e2e (or existing convention)
  references/                # owner-approved UI images only; read-only
```
No need to create empty folders. Prefer domain boundaries and shared UI primitives over premature abstractions. Do not expose data through Next.js static builds, caches or public files. Live session and patient data routes must be protected and not publicly cached; backend enforces every request.

## 5. Reporting and completion
Use actual repository commands to lint, typecheck, test, build and run browser flows; document commands and results, not merely claims. Run the validation checklist, capture synthetic screenshots at desktop/tablet widths, review for clinical clarity and visual consistency. Update `SPEC.md`, `PLANS.md`, `README.md`; list completed IDs, files changed, test counts/failures/skips, remaining blockers, clinical/live features intentionally disabled and exact run commands. Do not mark blocked requirements complete. Stop at Phase A boundary unless authorized to integrate. No production deployment or clinical validation claims.
