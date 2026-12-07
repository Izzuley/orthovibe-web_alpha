# OrthoVIBE clinician web app — DATA_CONTRACTS.md

Version 1.0 | 2026-12-06 | Proposed frontend service boundary; not approved backend API

## 1. Contract ownership
FastAPI owns authorization, validation, clinical rules, fusion, schedule, timestamps, audit, persistence and storage access. The frontend renders server-authoritative state and submits authorized action intents. MySQL/OCI or approved provider not accessed directly. Phase A implements TypeScript interfaces + deterministic mock adapter, using the same API facade as future live adapter. Do not create another backend inside Next.js; a narrow server-side session proxy/BFF may be considered only with approved integration. Routes below are operation proposals, not claims that endpoints exist; reconcile with FastAPI OpenAPI before Phase B. Never call live endpoints in Phase A. Validate runtime responses at boundary (e.g. Zod or existing equivalent). Strict null/unknown handling; do not cast unvalidated JSON into trusted types.

## 2. Core domain contract (names proposed)
All IDs opaque strings; dates ISO 8601 UTC with offsets, date-only fields ISO calendar dates; UI MYT (`Asia/Kuala_Lumpur`). Numeric units explicit; timestamps for measured, received and processed events distinguished. List pagination uses cursor or page with total/filter semantics agreed by backend. Null means unavailable; no empty string/zero as substitute. Omit unauthorized fields rather than send them. Include `version` for concurrency on mutations. Use `serverTime`, `lastUpdatedAt` and authoritative freshness; no client inference of clinical state. Server aggregates must respect filters and permissions.

```ts
// Illustrative minimum shape; align with approved shared schema before live mode.
type Id = string;
type ISOTime = string;
type Priority = 'green' | 'yellow' | 'red' | 'unknown';
type Freshness = 'current' | 'stale' | 'missing' | 'unknown';
type Layer = 'rule' | 'ai';
type ModelMode = 'active' | 'silent' | 'unavailable';
type EpisodeState = 'active' | 'completed' | 'archived';
type AlertState = 'open' | 'acknowledged' | 'in_review' | 'escalated' | 'resolved';
type Role = 'research_nurse' | 'surgeon' | 'pi' | 'data_manager' | 'administrator' | 'technical_support' | 'patient';
type Capability = string; // explicit finite allowlist in implementation; never trust arbitrary role switches
interface Session { userId: Id; displayName: string; role: Role; capabilities: Capability[]; expiresAt: ISOTime; environment: 'synthetic' | 'clinical'; }
interface EpisodeSummary {
  id: Id; studyId: string; displayLabel: string; procedure: string;
  surgeryDate: string | null; monitoringStartAt: ISOTime | null; monitoringEndAt: ISOTime | null;
  postOpDay: number | null; state: EpisodeState; assignedTeamLabel: string | null;
  priority: Priority; freshness: Freshness; lastObservationAt: ISOTime | null;
  openAlertCount: number; nextDueAt: ISOTime | null; adherence: AdherenceSummary | null;
  latestObservation: Observation | null; version: string;
}
interface Measurement {
  value: number | null; unit: string; measuredAt: ISOTime | null;
  quality: 'valid' | 'flagged' | 'invalid' | 'missing' | 'unknown';
  source: 'manual' | 'device' | 'caregiver' | 'unknown'; qualityReason: string | null;
}
type VitalKey = 'spo2' | 'temperature' | 'systolicBp' | 'diastolicBp' | 'heartRate' | 'painNrs' | 'respiratoryRate';
type SymptomKey = 'fever' | 'shortnessOfBreath' | 'chestPain' | 'feelingUnwell' | 'calfPain' | 'dressingStain';
interface Observation {
  id: Id; episodeId: Id; measuredAt: ISOTime; receivedAt: ISOTime | null;
  measurements: Partial<Record<VitalKey, Measurement>>;
  symptoms: Partial<Record<SymptomKey, boolean | null>>;
  optionalSymptoms?: { code: string; value: boolean | null; recordedAt: ISOTime | null }[];
  // no experimental target/labels, no direct model features required in frontend
}
interface BaselineOrRange { key: VitalKey; unit: string; baseline: number | null; baselineAt: ISOTime | null; lower: number | null; upper: number | null; source: string; policyVersion: string; }
interface ShapContributor { featureLabel: string; inputValue: number | string | null; inputUnit: string | null; contribution: number; }
// Discriminated union: silent/unavailable payload contains no score or attribution.
type Prediction =
  | { mode: 'active'; observationId: Id; predictedAt: ISOTime; horizonHours: 24;
      probability: number; modelVersion: string; outputSpace: string; contributors: ShapContributor[];
      simulated: boolean }
  | { mode: 'silent' | 'unavailable'; reasonCode: string };
interface Alert {
  id: Id; episodeId: Id; layer: Layer; priority: 'yellow' | 'red'; state: AlertState;
  createdAt: ISOTime; dueAt: ISOTime | null; acknowledgedAt: ISOTime | null;
  resolvedAt: ISOTime | null; observationId: Id | null; triggerSummary: string | null;
  ruleCode: string | null; policyVersion: string | null; prediction: Prediction | null;
  assigneeLabel: string | null; allowedActions: AlertAction[]; version: string;
}
type AlertAction = 'acknowledge' | 'record_action' | 'escalate' | 'resolve';
interface AlertActionIntent { alertId: Id; action: AlertAction; expectedVersion: string; idempotencyKey: string; note?: string; outcomeCode?: string; escalationTargetId?: Id; }
interface AuditEvent { id: Id; resourceType: string; resourceId: Id; eventType: string; actorLabel: string; occurredAt: ISOTime; summary: string; }
type TaskKind = 'vitals' | 'pain' | 'rehab' | 'consultation';
type TaskStatus = 'upcoming' | 'due' | 'completed' | 'late' | 'missed' | 'unknown' | 'cancelled';
interface ScheduledTask { id: Id; episodeId: Id; kind: TaskKind; dueAt: ISOTime; completedAt: ISOTime | null; status: TaskStatus; scheduleVersion: string; }
interface AdherenceSummary { kind: TaskKind; completed: number | null; eligibleDue: number | null; late: number | null; missed: number | null; unknown: number | null; periodStart: ISOTime; periodEnd: ISOTime; definitionVersion: string; }
interface Video { id: Id; title: string; description: string; language: 'en' | 'ms' | 'other'; durationSeconds: number | null; status: 'draft' | 'published' | 'archived'; updatedAt: ISOTime; version: string; }
interface RehabAssignment { id: Id; episodeId: Id; videoId: Id; assignedAt: ISOTime; viewedAt: ISOTime | null; completedAt: ISOTime | null; status: 'assigned' | 'viewed' | 'completed' | 'unknown' | 'cancelled'; }
interface Consultation { id: Id; episodeId: Id; clinicianId: Id; clinicianLabel: string; startAt: ISOTime; endAt: ISOTime; status: 'scheduled' | 'completed' | 'cancelled' | 'no_show'; joinAvailable: boolean; version: string; }
```

Notes: episode summary may instead supply separate aggregate/compact observation DTO; avoid overfetch. Extend only with required fields and document provenance. Priority is not lifecycle or freshness. Existing Red plus stale remains Red + stale. Rule-based and AI alerts separate, AI-only priority cannot be Red. Approved active model is server-authorized; `simulated` cannot appear in clinical mode. Active probability bounded 0–1; reject invalid values, display percentage with sensible precision. No hidden data in silent DTO or response caches. Optional baseline/ranges authoritative only; if absent don't infer. If symptom missing/null, display not recorded. Use actual values and units, no rounding that changes clinical meaning. Do not derive status from thresholds, post-op day from ambiguous dates, or schedule from synthetic ML observation counts. A task eligible denominator excludes future/cancelled only according to approved policy, not automatically by UI; zero denominator displays `Not applicable`, null displays `Unavailable`. Adherence percent only if valid counts returned, with explicit fraction; never conflate video view with completion. Scope every resource by authorized episode/team.

## 3. Operations and proposed endpoints
Use a typed service facade and mock implementation first. Actual FastAPI endpoints/methods will be versioned and reviewed by backend owner. Do not implement routes merely because proposed here.

| Service operation | Illustrative HTTP boundary | Expected behavior |
|---|---|---|
| getSession, signOut | GET `/v1/session`, POST `/v1/session/logout` | server role/capabilities, expiry; sign-in/MFA external approved integration |
| listWard, getWardSummary | GET `/v1/ward/episodes`, `/v1/ward/summary` | scoped priority/freshness/filter/sort/page, counts and timestamp |
| listEpisodes, getEpisode | GET `/v1/episodes`, `/v1/episodes/{id}` | scoped registry/detail |
| enrollEpisode, updateEpisode, completeEpisode | POST/PATCH `/v1/episodes`, `/v1/episodes/{id}`, POST `.../complete` | validated fields, expected version, audit; no clinical eligibility decision |
| listObservations, getBaselineRanges | GET `.../observations`, `.../reference-context` | chronological raw values, quality, source, range provenance |
| getPrediction | GET `.../prediction` | only authorized active scores; silent/unknown no numeric payload |
| listAlerts, getAlert | GET `/v1/alerts`, `/v1/alerts/{id}` | scoped filters/history, allowed actions and reasons |
| applyAlertAction | POST `/v1/alerts/{id}/actions` | version/idempotency, server transition and audit, returned updated alert/episode |
| listAuditEvents | GET `.../audit` | limited authorized event history, immutable server record |
| listTasks, getAdherence | GET `.../tasks`, `.../adherence` | schedule slots, counts/definitions |
| listVideos, create/update/archiveVideo | GET/POST `/v1/rehab/videos`, PATCH/POST `.../{id}/archive` | authorized metadata and version; no real upload in demo |
| requestVideoUpload/Playback | POST `.../upload-session`, GET `.../{id}/playback` | backend-approved private signed URLs, validation/expiry, actual provider pending |
| assignVideo, listAssignments | POST/GET `.../rehab/assignments` | published item, permitted episode, immutable history |
| list/create/updateConsultations | GET/POST `/v1/consultations`, PATCH `.../{id}` | server scheduling/cancellation/overlap checks |
| requestConsultationJoin | POST `.../{id}/join` | only approved provider/authorized time, unavailable by default |
| getReport, requestExport | GET `/v1/reports/operational`, POST `/v1/reports/exports` | authorized aggregates, definitions, audit, de-identification |
| listStaff, updateStaff | GET `/v1/admin/staff`, PATCH `.../{id}` | approved role grants/disable, no self-elevation, audit |
| getServiceStatus | GET `/v1/status` | sanitized availability, server time, data lag |

List responses: `{ items, nextCursor, total?, serverTime, lastUpdatedAt }`; errors structured `{ code, message, fieldErrors?, correlationId? }`, generic user-safe text; don't leak clinical identifiers. Authentication 401 → expired session/login; 403/404 inaccessible → safe no disclosure; 409 version mismatch → refresh/review (never replay destructive action blindly); 422 field errors; 429/503 → retry/backoff/degraded status. Distinguish network loss from server rejection. No optimistic clinical mutations; update only after authoritative response and invalidate affected lists/aggregates. Disable duplicate action while pending, idempotency for retried mutation. No automated background retries for ambiguous write outcomes without verification. Polling proposal for mock/live later: configurable ~30s when visible, manual refresh, backoff, stop when hidden/unauthorized, abort obsolete requests; actual freshness thresholds determined server-side, not polling interval. Do not claim near-real-time availability without measured integration.

## 4. Mock adapter and data scenarios
Deterministic synthetic fixture set: 12–18 episodes with stable fake IDs `DEMO-001` etc, mix of active/completed/archived, routine/review/urgent/unknown/stale, at least one Red + stale, multiple independent alerts for one episode, rule and simulated active AI Yellow, silent-mode and unavailable predictions; multiple post-op days and observation timestamps, missing/flagged readings, symptoms yes/no/null, no baseline for some, BP pair, optional RR absent, no schedule/zero denominator, late/missed/complete tasks, draft/published/archived videos, varied consultation states, restricted roles. Demonstrate 42-set schedule example only as fictional configurable slots; no clinical trigger generator. Mock state uses explicit seeded clock and in-memory store across client navigation; reset session clearly; no clinical persistent cache. Mock operations simulate loading and explicit failures (network, 403, 409, 422, unavailable) with deterministic toggle/test fixtures, not random flakiness. Compute mock aggregates from fixture records consistently. No real patient names, clinical outcomes asserted as fact, direct spreadsheet data ingestion, external calls, or fake cloud uploads. Export only demo rows under authorization. Demonstrate safe file selection/preview with local object URL and revoke on cleanup; no upload to external service.

## 5. Proposed demo alert transitions (not clinical SOP)
Open → acknowledged → in_review (record action) → escalated or resolved; allow escalate directly from open/ack/in_review with required target/reason if permitted by fixture; acknowledge after escalation only if not previously acknowledged and backend allowed; record additional actions in unresolved states; resolve from acknowledged/in_review/escalated with outcome/reason and permission, never directly from unreviewed open. Every successful mutation appends timestamped event with actor/action, retains original priority/source and original alert; resolution does not imply patient priority Green. Mock backend-like adapter computes permitted actions and returns new version; backend final state machine and clinical roles pending. No automatic de-escalation, notification, timer closure or diagnosis. Reopening is not part of Phase A; new events remain independent. Demonstrate stale conflict and duplicate prevention. Alert detail should reflect current state and historical trail without losing original trigger.
