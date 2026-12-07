import {z} from 'zod'
import {assertWritable,getAudit,now,onReset,requireRole,writeEvent} from '@/lib/runtime'
import {anchor,seedClinical,taskKinds} from './fixtures'
import {predictionSchema,type AdherenceSummary,type Alert,type AlertAction,type AlertActionIntent,type EpisodeInput,type EpisodeState,type EpisodeSummary,type ReportScope,type ScheduledTask,type TaskKind} from './types'
export * from './types'
export {fixtureText} from './fixtures'

let data=seedClinical()
type EpisodeRecord=typeof data.episodes[number]
const receipts=new Map<string,{fingerprint:string;result:Alert}>()
onReset(()=>{data=seedClinical();receipts.clear()})
const read=()=>requireRole('research_nurse','surgeon','pi')
const write=()=>requireRole('research_nurse','surgeon')
function fail(code:string):never{throw new Error(code)}
function scoped(id:string,team=read().team){return data.episodes.find(ep=>ep.id===id&&ep.assignedTeamLabel===team)}
function requireEpisode(id:string){return scoped(id)??fail('unavailable')}
function version(row:{version:string},expected:string){if(row.version!==expected)fail('conflict')}
const next=(v:string)=>String(Number(v)+1)
function calendarDay(value:string){return /^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value}
function localDay(iso:string){return new Date(Date.parse(iso)+8*3600000).toISOString().slice(0,10)}
const textField=z.string().trim().min(1).max(120)
const instant=z.string().datetime({offset:true}).refine(v=>calendarDay(v.slice(0,10)))
const inputSchema=z.object({
  studyId:z.string().trim().regex(/^DEMO-[A-Z0-9-]{1,20}$/i).transform(s=>s.toUpperCase()), displayLabel:textField,
  assignedTeamLabel:textField, consentStatus:z.literal('recorded'), surgeryDate:z.string().refine(calendarDay),
  monitoringStartAt:instant, monitoringEndAt:instant
}).strict()
function validateInput(value:EpisodeInput,team:string,existing?:string){
  const result=inputSchema.safeParse(value)
  if(!result.success)fail('invalid')
  const input=result.data
  if(input.assignedTeamLabel!==team)fail('forbidden')
  if(Date.parse(input.monitoringEndAt)<=Date.parse(input.monitoringStartAt)||input.surgeryDate>localDay(input.monitoringStartAt))fail('invalid')
  if(data.episodes.some(ep=>ep.studyId===input.studyId&&ep.id!==existing))fail('duplicate')
  return {...input,monitoringStartAt:new Date(input.monitoringStartAt).toISOString(),monitoringEndAt:new Date(input.monitoringEndAt).toISOString()}
}

function summarizeTasks(kind:TaskKind,tasks:ScheduledTask[],available:boolean,periodStart:string,periodEnd:string):AdherenceSummary{
  const group=tasks.filter(slot=>slot.kind===kind), due=group.filter(slot=>slot.eligible)
  return {kind,completed:available?due.filter(slot=>slot.completedAt!==null).length:null,eligibleDue:available?due.length:null,
    late:available?due.filter(s=>s.status==='late').length:null,missed:available?due.filter(s=>s.status==='missed').length:null,
    unknown:available?due.filter(s=>s.status==='unknown').length:null,upcoming:available?group.filter(s=>s.status==='upcoming').length:null,
    periodStart,periodEnd,definitionVersion:group[0]?.scheduleVersion??'DEMO-slots/v1'}
}
function summarize(ep:EpisodeRecord):EpisodeSummary{
  const pending=data.alerts.filter(a=>a.episodeId===ep.id&&a.state!=='resolved').sort((a,b)=>a.createdAt.localeCompare(b.createdAt))
  const latestObservation=data.observations.filter(o=>o.episodeId===ep.id).at(-1)??null
  const tasks=data.tasks.filter(s=>s.episodeId===ep.id)
  const nextDue=tasks.filter(t=>t.status==='upcoming'||t.status==='due').sort((a,b)=>a.dueAt.localeCompare(b.dueAt))[0]
  const {hasSchedule,...summary}=ep
  return structuredClone({...summary,openAlertCount:pending.length,oldestPendingAt:pending[0]?.createdAt??null,lastObservationAt:latestObservation?.measuredAt??null,latestObservation,
    nextDueAt:nextDue?.dueAt??null,overdueObservationCount:tasks.filter(s=>s.kind==='vitals'&&(s.status==='missed'||s.status==='due')).length,
    adherence:hasSchedule?summarizeTasks('vitals',tasks,true,ep.monitoringStartAt??anchor,ep.monitoringEndAt??anchor):null})
}
export function listEpisodes(){const {team}=read();return data.episodes.filter(ep=>ep.assignedTeamLabel===team).map(summarize)}
export function getEpisode(id:string){const ep=scoped(id);return ep?summarize(ep):null}
export function listObservations(id:string){requireEpisode(id);return structuredClone(data.observations.filter(o=>o.episodeId===id))}
export function getBaselineRanges(id:string){requireEpisode(id);return structuredClone(data.baselines.get(id)??[])}
export function getPrediction(id:string){requireEpisode(id);return predictionSchema.parse(data.predictions.get(id)??{mode:'unavailable',reasonCode:'no_model'})}
export function listTasks(id:string){requireEpisode(id);return structuredClone(data.tasks.filter(s=>s.episodeId===id))}
export function getAdherence(id:string){const ep=requireEpisode(id),tasks=listTasks(id);return taskKinds.map(kind=>summarizeTasks(kind,tasks,ep.hasSchedule,ep.monitoringStartAt??anchor,ep.monitoringEndAt??anchor))}

export function enrollEpisode(input:EpisodeInput){
  const {team}=write();assertWritable();const fields=validateInput(input,team)
  const ep:EpisodeRecord={...fields,id:'ep-'+String(data.episodes.length+1).padStart(3,'0'),postOpDay:null,priority:'unknown',freshness:'missing',state:'active',procedure:'ACL reconstruction',version:'1',hasSchedule:false}
  writeEvent('episode',ep.id,'enroll');data.episodes.push(ep);return summarize(ep)
}
export function updateEpisode(id:string,expectedVersion:string,input:EpisodeInput){
  const {team}=write();assertWritable();const ep=requireEpisode(id);version(ep,expectedVersion)
  if(ep.state!=='active')fail('invalid')
  const fields=validateInput(input,team,id)
  writeEvent('episode',id,'update');Object.assign(ep,fields,{version:next(ep.version),postOpDay:fields.surgeryDate===ep.surgeryDate?ep.postOpDay:null});return summarize(ep)
}
export function completeEpisode(id:string,expectedVersion:string,target:Extract<EpisodeState,'completed'|'archived'>,reason:string){
  write();assertWritable();const ep=requireEpisode(id);version(ep,expectedVersion)
  if(!reason?.trim()||reason.length>1000||!['completed','archived'].includes(target)||ep.state==='archived'||ep.state===target)fail('invalid')
  if(data.alerts.some(a=>a.episodeId===id&&a.state!=='resolved'))fail('active_alerts')
  writeEvent('episode',id,target,reason.trim());ep.state=target;ep.version=next(ep.version);return summarize(ep)
}

function allowed(alert:Alert):AlertAction[]{
  if(alert.state==='resolved')return []
  const actions:AlertAction[]=[]
  if(!alert.acknowledgedAt)actions.push('acknowledge')
  actions.push('record_action')
  if(alert.state!=='escalated')actions.push('escalate')
  if(alert.state!=='open')actions.push('resolve')
  return actions
}
function project(alert:Alert):Alert{
  if(alert.layer==='ai'&&(alert.priority!=='yellow'||alert.prediction?.mode!=='active'))fail('invalid')
  return structuredClone({...alert,prediction:alert.prediction?predictionSchema.parse(alert.prediction):null,allowedActions:read().role==='pi'?[]:allowed(alert)})
}
export function listAlerts(episodeId?:string){
  const {team}=read();if(episodeId)requireEpisode(episodeId)
  return data.alerts.filter(a=>(!episodeId||a.episodeId===episodeId)&&scoped(a.episodeId,team)).map(project)
}
export function getAlert(id:string){
  const {team}=read(), row=data.alerts.find(a=>a.id===id)
  return row&&scoped(row.episodeId,team)?project(row):null
}
export function listAlertAudit(id:string){if(!getAlert(id))fail('unavailable');return getAudit('alert',id)}
const recordedHistory:Record<string,[string,string,string,string][]> = {
  'al-002':[['acknowledge','2026-12-05T13:42:00Z','Ward clinician','']],
  'al-005':[['acknowledge','2026-12-06T02:07:00Z','Ward clinician',''],['record_action','2026-12-06T02:12:00Z','Ward clinician','Review documented']],
  'al-006':[['acknowledge','2026-12-05T11:43:00Z','Ward clinician',''],['escalate','2026-12-05T12:02:00Z','Ward clinician','ward_lead']],
  'al-007':[['acknowledge','2026-12-05T17:18:00Z','Ward clinician',''],['resolve','2026-12-05T17:30:00Z','Ward clinician','review_documented']]
}
export function listAlertHistory(id:string){
  const alert=getAlert(id)
  if(!alert)fail('unavailable')
  return [{id:id+'-created',at:alert.createdAt,actor:'Demo service',action:'created',summary:''},
    ...(recordedHistory[id]??[]).map(([action,at,actor,summary],i)=>({id:id+'-e'+i,at:new Date(at).toISOString(),actor,action,summary})),
    ...listAlertAudit(id)].sort((a,b)=>a.at.localeCompare(b.at))
}
const actionInput=z.object({alertId:textField,episodeId:textField,expectedVersion:textField,idempotencyKey:z.string().min(1).max(160),
  action:z.enum(['acknowledge','record_action','escalate','resolve']),note:z.string().trim().max(1000).optional(),outcomeCode:textField.optional(),escalationTargetId:textField.optional()}).strict()
export function applyAlertAction(input:AlertActionIntent){
  const actor=write()
  const checked=actionInput.safeParse(input);if(!checked.success)fail('invalid')
  const intent=checked.data
  const alert=data.alerts.find(a=>a.id===intent.alertId&&a.episodeId===intent.episodeId)
  if(!alert||!scoped(alert.episodeId,actor.team))fail('unavailable')
  const key=actor.userId+'|'+intent.idempotencyKey,fingerprint=JSON.stringify(intent), receipt=receipts.get(key)
  if(receipt){if(receipt.fingerprint!==fingerprint)fail('conflict');return structuredClone(receipt.result)}
  assertWritable();version(alert,intent.expectedVersion)
  if(!allowed(alert).includes(intent.action))fail('invalid')
  if(intent.action!=='acknowledge'&&!intent.note)fail('invalid')
  if(intent.action==='escalate'&&!['surgeon','ward_lead'].includes(intent.escalationTargetId??''))fail('invalid')
  if(intent.action==='resolve'&&!['review_documented','followup_arranged','handed_over'].includes(intent.outcomeCode??''))fail('invalid')
  const updated={...alert,assigneeLabel:actor.name,version:next(alert.version)}
  if(intent.action==='acknowledge'){updated.acknowledgedAt=now();if(alert.state==='open')updated.state='acknowledged'}
  if(intent.action==='record_action'&&alert.state!=='escalated')updated.state='in_review'
  if(intent.action==='escalate')updated.state='escalated'
  if(intent.action==='resolve'){updated.state='resolved';updated.resolvedAt=now()}
  const summary=[intent.action==='escalate'?intent.escalationTargetId:intent.action==='resolve'?intent.outcomeCode:null,intent.note].filter(Boolean).join(' · ')
  writeEvent('alert',alert.id,intent.action,summary)
  Object.assign(alert,updated);const result=project(alert)
  receipts.set(key,{fingerprint,result:structuredClone(result)});return result
}

export function clinicalReport(scope:ReportScope){
  const actor=requireRole('research_nurse','surgeon','pi','data_manager')
  if(!calendarDay(scope.from)||!calendarDay(scope.to)||scope.from>scope.to)fail('invalid')
  if(scope.episodeId&&actor.role==='data_manager')fail('forbidden')
  if(scope.episodeId&&!scoped(scope.episodeId,actor.team))fail('unavailable')
  const episodes=data.episodes.filter(ep=>ep.assignedTeamLabel===actor.team&&(!scope.episodeId||ep.id===scope.episodeId))
  const ids=new Set(episodes.map(ep=>ep.id))
  const inWindow=(iso:string)=>{const day=localDay(iso);return day>=scope.from&&day<=scope.to}
  const alerts=data.alerts.filter(a=>ids.has(a.episodeId)&&inWindow(a.createdAt))
  const observed=data.observations.filter(o=>ids.has(o.episodeId)&&inWindow(o.measuredAt))
  const slots=data.tasks.filter(s=>ids.has(s.episodeId)&&inWindow(s.dueAt))
  const acknowledged=alerts.filter(a=>a.acknowledgedAt!==null)
  const daily=new Map<string,{day:string;observations:number;alerts:number}>()
  function addDay(iso:string,kind:'observations'|'alerts'){const day=localDay(iso);const row=daily.get(day)??{day,observations:0,alerts:0};row[kind]++;daily.set(day,row)}
  observed.forEach(o=>addDay(o.measuredAt,'observations'));alerts.forEach(a=>addDay(a.createdAt,'alerts'))
  const available=episodes.some(ep=>ep.hasSchedule)
  return {active:episodes.filter(ep=>ep.state==='active').length,completed:episodes.filter(ep=>ep.state==='completed').length,archived:episodes.filter(ep=>ep.state==='archived').length,
    red:alerts.filter(a=>a.priority==='red').length,yellow:alerts.filter(a=>a.priority==='yellow').length,rule:alerts.filter(a=>a.layer==='rule').length,ai:alerts.filter(a=>a.layer==='ai').length,
    acknowledged:acknowledged.length,totalAckMinutes:acknowledged.reduce((sum,a)=>sum+(Date.parse(a.acknowledgedAt!)-Date.parse(a.createdAt))/60000,0),
    unreportedSchedules:episodes.filter(ep=>!ep.hasSchedule).length,
    adherence:taskKinds.map(kind=>{const s=summarizeTasks(kind,slots,available,scope.from,scope.to);return {kind,completed:s.completed,eligible:s.eligibleDue,late:s.late??0,missed:s.missed??0,unknown:s.unknown??0,scheduleVersion:[...new Set(slots.filter(t=>t.kind===kind).map(t=>t.scheduleVersion))].sort().join(', ')||'—'}}),
    daily:[...daily.values()].sort((a,b)=>a.day.localeCompare(b.day))}
}
