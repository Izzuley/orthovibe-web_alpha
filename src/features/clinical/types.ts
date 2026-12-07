import { z } from 'zod'

export type Priority = 'green' | 'yellow' | 'red' | 'unknown'
export type Freshness = 'current' | 'stale' | 'missing' | 'unknown'
export type EpisodeState = 'active' | 'completed' | 'archived'
export type Layer = 'rule' | 'ai'
export type ModelMode = 'active' | 'silent' | 'unavailable'
export type AlertState = 'open' | 'acknowledged' | 'in_review' | 'escalated' | 'resolved'
export type AlertAction = 'acknowledge' | 'record_action' | 'escalate' | 'resolve'
export const units = { spo2: '%', temperature: '°C', systolicBp: 'mmHg', diastolicBp: 'mmHg', heartRate: 'bpm', painNrs: '/10', respiratoryRate: 'breaths/min' } as const
export type VitalKey = keyof typeof units
export const symptomKeys = ['fever','shortnessOfBreath','chestPain','feelingUnwell','calfPain','dressingStain'] as const
export type SymptomKey = typeof symptomKeys[number]
const instant = z.string().datetime({offset:true})
const measure = z.object({
  value:z.number().finite().nullable(), unit:z.string(), measuredAt:instant.nullable(),
  quality:z.enum(['valid','flagged','invalid','missing','unknown']),
  source:z.enum(['manual','device','caregiver','unknown']), qualityReason:z.string().nullable()
})
export type Measurement = z.infer<typeof measure>
export interface Observation {
  id:string; episodeId:string; measuredAt:string; receivedAt:string|null
  measurements:Partial<Record<VitalKey,Measurement>>; symptoms:Partial<Record<SymptomKey,boolean|null>>
}
export const observationSchema = z.object({
  id:z.string().min(1), episodeId:z.string().min(1), measuredAt:instant, receivedAt:instant.nullable(),
  measurements:z.object(Object.fromEntries(Object.keys(units).map(k=>[k,measure.optional()]))).strict(),
  symptoms:z.object(Object.fromEntries(symptomKeys.map(k=>[k,z.boolean().nullable().optional()]))).strict()
}).superRefine((obs,ctx)=>{
  for(const [key,raw] of Object.entries(obs.measurements)) {
    const m=raw as Measurement|undefined
    if(m && (m.unit!==units[key as VitalKey] || (m.quality==='missing' && m.value!==null))) ctx.addIssue({code:'custom',message:'invalid',path:['measurements',key]})
  }
})
export interface BaselineOrRange { key:VitalKey; unit:string; baseline:number|null; baselineAt:string|null; lower:number|null; upper:number|null; source:string; policyVersion:string }
const activePrediction=z.object({
  mode:z.literal('active'), observationId:z.string().min(1), predictedAt:instant, horizonHours:z.literal(24),
  probability:z.number().min(0).max(1), modelVersion:z.string().min(1), outputSpace:z.string().min(1),
  contributors:z.array(z.object({featureLabel:z.string(),inputValue:z.union([z.string(),z.number()]).nullable(),inputUnit:z.string().nullable(),contribution:z.number().finite()})),
  simulated:z.literal(true)
})
export const predictionSchema=z.union([activePrediction,z.object({mode:z.enum(['silent','unavailable']),reasonCode:z.string()})])
export type Prediction=z.infer<typeof predictionSchema>
export type ShapContributor=z.infer<typeof activePrediction>['contributors'][number]
export type TaskKind='vitals'|'pain'|'rehab'|'consultation'
export type TaskStatus='upcoming'|'due'|'completed'|'late'|'missed'|'unknown'|'cancelled'
export interface ScheduledTask { id:string; episodeId:string; kind:TaskKind; dueAt:string; completedAt:string|null; status:TaskStatus; scheduleVersion:string; eligible:boolean }
export interface AdherenceSummary { kind:TaskKind; completed:number|null; eligibleDue:number|null; late:number|null; missed:number|null; unknown:number|null; upcoming:number|null; periodStart:string; periodEnd:string; definitionVersion:string }
export interface EpisodeSummary {
  id:string; studyId:string; displayLabel:string; procedure:string; surgeryDate:string|null; monitoringStartAt:string|null; monitoringEndAt:string|null; postOpDay:number|null;
  state:EpisodeState; assignedTeamLabel:string|null; priority:Priority; freshness:Freshness; lastObservationAt:string|null;
  openAlertCount:number; nextDueAt:string|null; adherence:AdherenceSummary|null; latestObservation:Observation|null; version:string; consentStatus:'recorded'; oldestPendingAt:string|null; overdueObservationCount:number
}
export interface EpisodeInput {studyId:string;displayLabel:string;surgeryDate:string;monitoringStartAt:string;monitoringEndAt:string;assignedTeamLabel:string;consentStatus:'recorded'}
export interface Alert {
  id:string; episodeId:string; layer:Layer; priority:'yellow'|'red'; state:AlertState; createdAt:string; dueAt:string|null; acknowledgedAt:string|null; resolvedAt:string|null;
  observationId:string|null; triggerSummary:string|null; triggerSummaryMs:string|null; ruleCode:string|null; policyVersion:string|null; prediction:Prediction|null; assigneeLabel:string|null; allowedActions:AlertAction[]; version:string
}
export interface AlertActionIntent {alertId:string;episodeId:string;action:AlertAction;expectedVersion:string;idempotencyKey:string;note?:string;outcomeCode?:string;escalationTargetId?:string}
export interface ReportScope {from:string;to:string;episodeId?:string}
