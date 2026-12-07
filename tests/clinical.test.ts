import {beforeEach,describe,expect,it} from 'vitest'
import {signOut,signIn,getAudit,setScenario,expireSession} from '@/lib/runtime'
import {applyAlertAction,clinicalReport,completeEpisode,enrollEpisode,getAdherence,getAlert,getEpisode,getPrediction,listAlerts,listEpisodes,listObservations,listTasks,observationSchema,predictionSchema,updateEpisode,type AlertAction} from '@/features/clinical'
const demo={studyId:'DEMO-888',displayLabel:'Demo E88',surgeryDate:'2026-12-01',monitoringStartAt:'2026-12-02T08:00:00+08:00',monitoringEndAt:'2026-12-16T08:00:00+08:00',consentStatus:'recorded' as const,assignedTeamLabel:'ACL Ward'}
function intent(action:AlertAction,version='1',key=action as string){return {alertId:'al-001',episodeId:'ep-001',action,expectedVersion:version,idempotencyKey:key,note:'Simulated review',escalationTargetId:'surgeon',outcomeCode:'review_documented'}}
describe('WEB-01–07,10,13,14 clinical adapter',()=>{
 beforeEach(()=>{signOut();signIn('research_nurse')})
 it('preserves raw 0, missing symptoms, irregular timestamps and rejects unsupported units',()=>{
   const ob=listObservations('ep-006').at(-1)!
   expect(ob.measurements.painNrs?.value).toBe(0); expect(ob.symptoms.chestPain).toBeNull()
   expect(observationSchema.safeParse({...ob,measurements:{spo2:{...ob.measurements.spo2,unit:'mmHg'}}}).success).toBe(false)
   expect(observationSchema.safeParse({...ob,measurements:{spo2:{...ob.measurements.spo2,value:'98'}}}).success).toBe(false)
 })
 it('returns mode-specific projections and validated simulated probabilities',()=>{
   expect(getPrediction('ep-001')).toEqual({mode:'silent',reasonCode:'study_silent'})
   expect(getPrediction('ep-006').mode).toBe('unavailable')
   const active=getPrediction('ep-002')
   expect(predictionSchema.safeParse({...active,probability:1.01}).success).toBe(false)
   expect(predictionSchema.parse({...active,mode:'silent',reasonCode:'study_silent'})).not.toHaveProperty('contributors')
   expect(getAlert('al-003')).toMatchObject({priority:'yellow',layer:'ai',prediction:{simulated:true}})
 })
 it('keeps observations and alert data scoped, with detached result objects',()=>{
   expect(getEpisode('ep-015')).toBeNull();expect(getAlert('al-008')).toBeNull()
   expect(()=>listObservations('ep-015')).toThrow();const ep=listEpisodes()[0];ep.priority='green';expect(getEpisode('ep-001')?.priority).toBe('red')
   signOut();signIn('pi');expect(listAlerts()[0].allowedActions).toEqual([]);expect(()=>applyAlertAction(intent('acknowledge'))).toThrow()
   signOut();signIn('data_manager');expect(()=>listEpisodes()).toThrow();expect(()=>listAlerts()).toThrow()
   expect(()=>clinicalReport({from:'2026-12-01',to:'2026-12-06',episodeId:'ep-001'})).toThrow()
   expireSession();expect(()=>getPrediction('ep-002')).toThrow()
 })
 it('keeps unknown/zero denominator separate and reconciles eligible slots including late completions',()=>{
   const summary=getAdherence('ep-001')[0], slots=listTasks('ep-001').filter(r=>r.kind==='vitals')
   expect(slots).toHaveLength(42);expect(summary.completed).toBe(slots.filter(r=>r.eligible&&r.completedAt).length)
   expect(summary.eligibleDue).toBe(slots.filter(r=>r.eligible).length)
   expect(getAdherence('ep-005')[0].eligibleDue).toBeNull();expect(getAdherence('ep-012')[0].eligibleDue).toBe(0)
 })
 it('reconciles report dates and grouped counts to scoped rows',()=>{
   const result=clinicalReport({from:'2026-12-05',to:'2026-12-06',episodeId:'ep-001'})
   expect(result.red+result.yellow).toBe(2);expect(result.acknowledged).toBe(1)
   expect(result.totalAckMinutes).toBe(8);expect(result.daily.reduce((sum,d)=>sum+d.alerts,0)).toBe(2)
   expect(result.adherence.find(s=>s.kind==='vitals')?.eligible).toBe(5)
 })
 it('retains the urgent/stale state and independent alerts through a documented lifecycle',()=>{
   const replay=intent('acknowledge')
   const ack=applyAlertAction(replay);expect(ack.state).toBe('acknowledged')
   expect(applyAlertAction(replay)).toEqual(ack);expect(getAudit('alert','al-001')).toHaveLength(1)
   expect(()=>applyAlertAction({...replay,note:'different'})).toThrow()
   const reviewed=applyAlertAction(intent('record_action',ack.version));expect(reviewed.state).toBe('in_review')
   const escalated=applyAlertAction(intent('escalate',reviewed.version));expect(escalated.state).toBe('escalated')
   const result=applyAlertAction(intent('resolve',escalated.version));expect(result.state).toBe('resolved')
   expect(getEpisode('ep-001')).toMatchObject({priority:'red',freshness:'stale',openAlertCount:1})
   expect(getAlert('al-002')?.state).toBe('acknowledged');expect(getAlert('al-001')?.triggerSummary).toBe(ack.triggerSummary)
   expect(getAudit('alert','al-001')).toHaveLength(4)
 })
 it('supports direct escalation with later acknowledgement and documentation while preserving escalation',()=>{
   const r=applyAlertAction(intent('escalate'));const ack=applyAlertAction(intent('acknowledge',r.version))
   expect(ack.state).toBe('escalated');expect(ack.acknowledgedAt).toBeTruthy()
   expect(applyAlertAction(intent('record_action',ack.version)).state).toBe('escalated')
 })
 it('refuses wrong-patient, unsafe transition, conflict, missing target, offline write without mutation',()=>{
   for(const attempt of [{...intent('acknowledge'),episodeId:'ep-002'},intent('resolve'),intent('acknowledge','9'),{...intent('escalate'),escalationTargetId:''}])expect(()=>applyAlertAction(attempt)).toThrow()
   setScenario('offline');expect(()=>applyAlertAction(intent('acknowledge'))).toThrow()
   expect(getAlert('al-001')?.state).toBe('open');expect(getAudit('alert','al-001')).toHaveLength(0)
 })
 it('validates dates, unique studies, enrollment scope and lifecycle versions',()=>{
   expect(()=>enrollEpisode({...demo,surgeryDate:'2026-02-31'})).toThrow()
   expect(()=>enrollEpisode({...demo,assignedTeamLabel:'Other Ward'})).toThrow()
   const ep=enrollEpisode(demo);expect(ep.priority).toBe('unknown');expect(()=>enrollEpisode(demo)).toThrow()
   const edit=updateEpisode(ep.id,ep.version,{...demo,displayLabel:'Demo alias'})
   expect(()=>completeEpisode(ep.id,ep.version,'completed','Done')).toThrow()
   expect(()=>completeEpisode('ep-001','1','completed','Done')).toThrow()
   const done=completeEpisode(ep.id,edit.version,'completed','Fixture completed');expect(completeEpisode(ep.id,done.version,'archived','Fixture archived').state).toBe('archived')
 })
})
