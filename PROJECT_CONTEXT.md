# OrthoVIBE clinician web app — PROJECT_CONTEXT.md

Version 1.0 | 2026-12-06 | Review draft for synthetic development

## 1. Purpose, intended use and provenance
Ortho@VIBE / OrthoVIBE is a smartphone-integrated, AI-monitored virtual ward for postoperative day-care ACL reconstruction patients at UKM/HCTM. The clinician web app is the operational hub for supervising recovery at home, recognizing concerns, prioritizing review and recording actions. It supports the clinical team; it does not replace clinical judgment or establish that discharge is safe. Research aims: feasibility, safety, adverse-event detection, adherence and patient satisfaction. The proposal describes six healthy volunteers for usability/development, 25 prospective ACL patients and 25 historical comparators, and a 14-day home-monitoring period with day-15 follow-up; these are study design parameters, not hard limits on database capacity or proof of efficacy.

Evidence notation: **S** = directly stated in source; **D** = later project decision/discussion retained as working product direction; **E** = proposed engineering default for review, authorized for Phase A upon acceptance; **U** = unresolved, must not be hardcoded as clinical policy. Later product decisions may override the proposal for development, but a research/clinical change still needs appropriate sign-off before use.

Sources (retain originals read-only in project `sources/` or existing location; don't duplicate patient records):
- **S1** `PROJEK 2 GUTS OrthoVIBE - Revised AI Development Steps.docx`, sections 1.1.2, 1.2, 1.4.2–1.4.4, 1.6–1.13, Stages 2/3, Data Governance and Information Security. Includes nested tables with dashboard, outcome, SHAP, monitoring/alert details; these were directly extracted from the source, not inferred from the earlier recap.
- **S2** `GUTS.pdf`, pp. 6–8 (feasibility/viability/clinical impact, 5G/wearable/patient app/central clinician hub, Projects 1–4), p. 10 (phased clinical study), pp. 12–13 (project timeline). Page 7 is a conceptual system diagram, not a dashboard design spec. Page 2 logo art is a branding reference, not a mandate for neon UI.
- **S3** `OrthoVibe_Vital sign_Synthetic data format.pdf` p. 1 and `additional marker.docx`: supplied clinical categories, but unresolved overlapping/erroneous boundaries; do not operationalize in frontend.
- **D1** `GUTS Brainstorming.txt`, §§3–9, 11–15, 17–20: selected stack, role of app, Luscii, rehab correction, architecture.
- **D2** `Branch · SDD Notebook Development.txt`, `SDD Notebook Development.txt`, `General Brainstorm.txt` and saved SDD discussions: hybrid arbitration, experimental synthetic ML, modular monorepo. Multiple branch snapshots exist; use the latest explicitly agreed decisions, not incidental older wording.
- **D3** 2026-12-06 web-app discussion: Luscii is functional inspiration only; build a substantially better, modern clinical SaaS UI; component-scoped Markdown.
- **D4** `SDD_Codex_Healthcare_AI_Workflow_General.md`, §§4–6, 15–19: SDD ownership, derived spec/plan, test evidence and scope. General framework remains project-agnostic; these files are component-specific.

## 2. Product architecture and scope
D: Monorepo components AI (rule-based, ML, fusion), backend, web app, mobile app, infrastructure. Web = Next.js/TypeScript + Tailwind/shadcn, chart library; mobile = React Native/Expo; shared backend = FastAPI; database = MySQL; cloud/object storage discussed OCI. A separate clarification mentioned AWS Lightsail as an initial option; infrastructure provider is not a frontend decision and requires reconciliation. Do not depend on CelcomDigi supplying a prebuilt dashboard, software, staff or infrastructure. No direct DB/AI model access from browser. No EMR integration (S1); future FHIR readiness is a backend concern, not a live integration requirement.

Phase A: interactive synthetic development app, all primary workflows below with deterministic fixtures and mock service persistence for current session. Phase B: integrate approved FastAPI contracts and auth, real-time refresh, storage, consultation and other services only when available and approved. Phase C: usability/security/clinical validation and governed release. No real data or patient notification in Phase A. Clinical AI and modified NEWS2 are separate components; their development need not finish to build this UI.

## 3. Roles and access (S1 + E)
S1 lists patient, research nurse, surgeon, PI, data manager, administrator, technical support. Patient is mobile-only. The following proposed least-privilege UI capabilities are Phase A demonstrations, not final institutional policy. Backend checks are mandatory before Phase B.

| Capability | Research nurse | Surgeon | PI | Data manager | Administrator | Technical support |
|---|---|---|---|---|---|---|
| Ward/patient details | assigned | assigned | approved oversight | de-identified/limited | no default | no default |
| Acknowledge / document alert | assigned | assigned | only if clinical privilege | no | no | no |
| Escalate / resolve | assigned per approved policy | assigned per approved policy | only if clinical privilege | no | no | no |
| Enroll / edit administrative episode data | assigned if authorized | assigned if authorized | approved | limited approved fields | no default | no |
| Rehab catalogue / assignments | authorized clinician | authorized clinician | oversight if authorized | no | no | no |
| Consultations | assigned | assigned | only if clinical privilege | limited reporting | no | no |
| Study reporting / exports | authorized operational view | authorized operational view | approved | approved de-identified | no default | no |
| Account/role administration | no | no | approval oversight | no | approved admin | no |
| System status / diagnostics | limited | limited | limited | limited | approved | sanitized only |

Roles are not interchangeable; PI/admin status alone does not grant clinical access. No self-elevation. Sensitive identifiers separately restricted. Demo role switch tests UI capabilities only; live entitlements and patient scope from server. Enrollment eligibility and consent remain clinical/research processes; UI can record approved status, never decide eligibility. Final role/action matrix requires PI/clinical/governance approval.

## 4. Functional requirements (IDs used by spec/tests)
| ID | Requirement | Evidence |
|---|---|---|
| WEB-01 | Secure clinician workspace; unique accounts, session and role-aware views | S1 governance |
| WEB-02 | Near-real-time ward list with patient episode, last reading, adherence and priority; Green/Yellow/Red plus explicit unavailable/stale states | S1 §1.1.2; E state handling |
| WEB-03 | Search/filter/sort patients; profile, enroll/edit episode, monitoring completion/archive views with safeguards | E, S1 study workflow |
| WEB-04 | Per-patient vital and pain time series; baseline/reference ranges where provided; historical observation and symptom log with times and provenance | S1 §1.1.2 |
| WEB-05 | Distinguish Layer 1 rule alerts and Layer 2 AI alerts, with explicit trigger and combined backend priority; AI risk/SHAP contextual only and gated by mode | S1 §§1.1.2,1.2,1.10; D2 |
| WEB-06 | Timestamped acknowledgement, notes/action, escalation and outcome/resolution; alert history and ownership; no client-side auto-resolution | S1 §1.1.2; E workflow |
| WEB-07 | Scheduled vs completed vital, pain, rehab and teleconsultation adherence, with missing/late/unknown and clear denominator | S1 §1.1.2; E, D1 override |
| WEB-08 | Clinician-managed instructional video catalogue, preview, upload/edit/archive, assignment and patient access/completion when available | D1 overrides S1 patient upload/review |
| WEB-09 | Teleconsultation appointment scheduler with patient, clinician, times, status, join link if configured, outcome note | S1 §1.1.2; E details |
| WEB-10 | Clinical/study reporting for operational monitoring, adherence, alert response, recorded outcomes and de-identified export where permitted; never fabricate outcome data | S1 research criteria; E presentation |
| WEB-11 | Administration/account access view, session settings, permission-denied screen and sanitized status for authorized roles | S1 governance; E |
| WEB-12 | English and Bahasa Malaysia; WCAG 2.1 AA; keyboard access; desktop-first/tablet usable | S1 §1.8; E layout |
| WEB-13 | Explicit offline/stale/partial-data/error/loading/empty states; safe retry, no fake freshness | S1 availability/downtime; E |
| WEB-14 | Clinical action audit trail, mode gating and provenance; de-identified technical diagnostics | S1 governance, §§1.10–1.12 |

## 5. Clinical domain and current data scope
Current prototype (D2): six numeric fields — SpO2 (% room-air context where known), temperature (°C), systolic BP and diastolic BP (mmHg), heart rate (bpm), pain NRS; six binary symptoms — reported fever, shortness of breath, chest pain, feeling unwell, calf pain, staining on dressing. Patient ID and observation timestamps are supporting fields; synthetic deterioration_24h is experimental ML target, not an observed outcome or a clinician input. Proposal uses respiratory rate, additional symptoms, pre-operative baseline, post-op day, age/sex/BMI and modified NEWS2; not all are in the current synthetic ML feature set. Web supports optional approved extra measurements/baselines in contracts without inventing values; show not available when absent. Keep postoperative day as episode metadata if dates/approved semantics exist, not a fabricated model input. Pain proposal NRS 0–10; marker starts at 1; UI displays raw 0 where supplied, not a clinical classification. No synthetic raw data used for clinical inference.

Hybrid AI (S1 §§1.2,1.4.2,1.10; D2):
- Layer 1 modified NEWS2 + clinical safety rules; primary safety authority. Development on hold per recent AI discussion. Layer 2 XGBoost predicts clinically significant deterioration within 24 hours of an observation; SHAP describes contribution to predicted risk, not cause/diagnosis. Proposal defines outcomes incl. unplanned ED attendance/readmission, treatment for infection, confirmed VTE and other serious escalations. Research labels require adjudication; alert flags are not outcomes.
- D2 arbitration: active approved ML may elevate Green to Yellow only; preserve Yellow/Red; cannot independently produce Red or downgrade. Backend supplies final priority, alert sources and individual triggers. Clinical decisions by clinician. Unavailable, pending and stale data are distinct from routine/Green.
- S1 validation gate: AUROC ≥0.80, lower 95% CI ≥0.75, non-inferior to modified NEWS2, calibration slope 0.8–1.2, subgroup disparity ≤10%. Synthetic results do not establish any gate. S1 specifies silent mode if not met; Stage 2 also silent. Silent predictions are logged server-side, not returned to care-facing UI; cannot affect live prioritization. Phase A may display clearly marked **simulated** active-mode fixtures for layout and tests; also test silent/unavailable mode. Never imply an approved model exists.

## 6. Explicit overrides and unresolved decisions
| ID | Topic | Working decision / implementation restriction |
|---|---|---|
| D-01 | Rehabilitation | Clinician/physio staff upload instructional videos; patients watch/follow. No patient video uploads, pose estimation or clinician annotation/review workflow. Track assigned/viewed/completed only if supported and defined; viewing is not proof of exercise performance. |
| D-02 | UI reference | Luscii functional workflows only. Do not reproduce its dated visuals; build original contemporary clinical SaaS UI. VELYS/Buddy are secondary functional references. |
| D-03 | Synthetic ML | Experimental longitudinal synthetic research with 12 clinical inputs; no validated clinical authority. S1 Stage 1 mentions synthetic development, §1.4.1 says robustness only; no resolution for real clinical training by frontend. |
| U-01 | Schedule | S1 §1.2 states twice daily Days 1–7, daily Days 8–14 (arithmetically 21, despite text stating 42); Stages 2/3 state four daily Days 1–7, two daily Days 8–14 (42). Synthetic ML plan: four daily 08/12/18/22 for 14 days (56), not clinical schedule. Backend must provide schedule/version/slots; Phase A fixture can illustrate 42-set schedule, clearly labelled demo. No client calculation based on a fixed schedule. |
| U-02 | Alert protocol | S1 §1.2 proposes Yellow NEWS2 3–4, pain ≥7, yellow symptom, two missed sets or ML threshold, review within 30 min; Red NEWS2 ≥5, any parameter 3 or red symptom, contact within 15 min. S3 pain 7–10 Red conflicts, SpO2 categories overlap, SBP “90–1300” typo, HR 90 overlaps and gaps exist. Clinician sign-off required for all rules, timing and symptom mappings. Frontend displays backend states/due times, never maps raw values to alert tiers. |
| U-03 | Monitoring coverage | S1 §1.2 proposes 08:00–22:00 and on-call pathway after hours; §1.7 describes phone/SMS fallback. Actual hours, contacts, timers, escalation chain, acknowledgement/closure authorization must be approved. No automatic real notifications from web. |
| U-04 | Devices & fields | Bluetooth vs manual, respiratory rate, fall/ECG and extra symptom scope unresolved. GUTS pp.7–8 describes broader programme; not all in P2 web MVP. No invented device integrations or live ECG/fall detection. |
| U-05 | AI authority | NEWS2 on hold; model training/threshold/validation, clinical mode, missing/stale rules and release approvals pending. Hide real predictions in silent mode, no fallback calculations. |
| U-06 | Study outcomes | S1 mixes 7-day and 14-day SAE analysis; historical comparator and outcome/analysis definitions need PI/statistical sign-off. Reports expose operational facts only, no inferential comparisons or efficacy claims. |
| U-07 | Infrastructure | OCI working architecture vs initial AWS Lightsail clarification; storage/auth/notification provider, hosting location, funding and approval unresolved. Web provider-agnostic; no deployment assumed. |
| U-08 | Enrollment/permissions | Exact patient assignment, consent workflow, administrative fields, clinician re-auth, resolution privileges and export access pending. Phase A proposed conservative rules above; live blocked. |
| U-09 | Teleconsultation | No provider selected, scheduling rules and recording policy not finalized. Phase A appointment management + clearly unavailable join unless safe fixture; no actual calls/recording. |
| U-10 | Rehab adherence | Which viewing/completion events count, assignment cadence and allowed file types/size approved by backend/clinical owner. No fabricated completion; no clinical exercise prescription authored by Codex. |
| U-11 | Visual approval | Sitemap, palette, layout and exact interactions in DESIGN.md are new proposed engineering decisions, not source mandates. Owner can approve/revise before Phase A. |

## 7. Governance and quality constraints
S1: UKM-controlled data; ethics/consent, unique study IDs and separate restricted linkage, least privilege, MFA for clinician/admin, unique accounts, session timeouts and sensitive re-authentication; tamper-evident audit of entries/edits/alerts/ack/export; TLS 1.3, AES-256 at rest and backups, encryption of videos, secure storage, retention seven years then secure destruction, daily incremental/weekly full backups, RTO ≤24h, RPO ≤4h, no live EMR; approved cross-border transfer only. These are system-level requirements, not claims frontend alone can satisfy. No PHI in client persistent storage, logs or public caches. Backend/infrastructure implement these with evidence; frontend must support them and never undermine them. Do not promise compliance or registration. S1 references IEC 62304, ISO 14971, IEC 62366-1, TRIPOD+AI, DECIDE-AI and clinical investigation/MDA readiness; formal review outside Phase A.

S1 technical/feasibility targets: ≥95% uptime, <5% data loss, alert latency <5 min, ≥90% acknowledgement within 30 min, <10% dismissed without review, SUS ≥70, ≥80% patients complete monitoring without assistance, ≥80% expected vital readings completed. Preserve underlying event timestamps and denominators; targets are research evaluation criteria, not demo pass claims. Use actual live validated evidence later.
