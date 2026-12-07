# OrthoVIBE clinician workspace

Phase A synthetic development build for the GUTS postoperative ACL virtual ward. Owner visual acceptance is pending. Authorization covers synthetic demonstration only.

## Run locally

From `web-app`, use Node.js 20.18 or newer and npm. The checked-in lockfile supplies the tested dependencies. The scripts invoke local Node entry points so they also work on the Windows project path containing `&`.

```powershell
npm ci
$env:NEXT_TELEMETRY_DISABLED='1'
npm run dev
```

Open [localhost:3000](http://localhost:3000) and choose **Research nurse**. Other demo personas open their authorized workspace. Settings contains language, expiry, sign-out and deterministic service scenarios. A hard reload or session end clears the demo session and resets mutations. The clock starts at 10:30 MYT on 6 December 2026 so samples and appointment times reconcile across runs.

## Demo walkthrough

- In **Ward overview**, filter urgent episodes and open DEMO-001. The Red priority stays visible alongside stale data. Compare the observation chart and exact-value log using the range controls.
- In **Alerts**, open the oxygen saturation rule alert. Acknowledge, record an action, escalate and resolve. The timeline retains the original trigger, patient, audit entries and timestamps. The independent pain alert remains available.
- In **Patients**, enroll with a unique DEMO-prefixed study ID and recorded consent and eligibility. The new episode has unknown priority and missing readings until explicit records exist.
- In **Rehabilitation**, preview the bundled silent playback sample or select a local MP4 or WebM up to 64 MiB. Save as draft, publish, assign and archive in the session. Historical assignments retain separate view and completion statuses.
- In **Consultations**, schedule or reschedule with MYT date and times. Open details to view history, cancel or record attendance when allowed. Demo join access is unavailable.
- Sign in as **Principal investigator** or **Data manager** for confirmed aggregate CSV export. Sign in as **Administrator** for sample staff management or **Technical support** for sanitized status.

## Implementation and boundaries

Next.js 16.5 App Router, React 19, strict TypeScript, Tailwind, shadcn-style primitives with Radix, Lucide, local Inter and Recharts. App Router serves a dynamic shell. Clinical and care service adapters use scoped in-memory fixtures with Zod validation where domain input crosses the service boundary. Refresh exercises availability and aborts superseded requests. Domain reads are synchronous in this build, so there is no asynchronous patient fetch to resolve against a later route. Future FastAPI reads will need a dedicated wrong-patient race regression test. The error scenarios exercise the same service boundaries used by visible actions.

The staff roster is a synthetic workflow separate from the fixed demo sign-in personas. The app has no production identity provider, data connection, model invocation, automated clinical scoring, file upload, call provider or notifications. Clinical timing, thresholds, monitoring coverage, entitlements, outcomes, infrastructure and media/consultation decisions remain in PROJECT_CONTEXT U-01–U-11. No clinical use or release is authorized.

## Verification

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm audit --omit=dev
```

Browser tests use installed Google Chrome and start the optimized build on port 3180. Set `BROWSER_CHANNEL=msedge` to use installed Edge. The screenshot directory is `evidence/`. The verified results and coverage are recorded in [PLANS.md](PLANS.md). Browser verification samples key screens and interactions. Formal assistive-technology, translation, clinical and governance review remain outside the demonstrated checks.

## Screenshots

[Ward desktop](evidence/ward-1440.png) · [Ward 1280](evidence/ward-1280.png) · [Ward tablet](evidence/ward-1024.png) · [Ward mobile](evidence/ward-375.png) · [Login](evidence/login.png)

[Patient overview](evidence/patient-overview.png) · [Observations](evidence/observations.png) · [Alert detail](evidence/alert-detail.png) · [Rehabilitation](evidence/rehabilitation.png) · [Consultations](evidence/consultations.png) · [Reports](evidence/reports.png) · [Administration](evidence/administration.png)

