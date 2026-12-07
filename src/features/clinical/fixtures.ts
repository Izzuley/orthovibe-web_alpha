import { observationSchema, predictionSchema, units, type Alert, type BaselineOrRange, type EpisodeState, type EpisodeSummary, type Freshness, type Measurement, type Observation, type Prediction, type Priority, type ScheduledTask, type TaskKind, type TaskStatus, type VitalKey } from './types'

export const anchor='2026-12-06T02:30:00.000Z'
const back=(minutes:number)=>new Date(Date.parse(anchor)-minutes*60000).toISOString()
const stamp=(day:string,hour:string)=>new Date(day+'T'+hour+':00+08:00').toISOString()
type EpisodeRecord=Pick<EpisodeSummary,'id'|'studyId'|'displayLabel'|'procedure'|'surgeryDate'|'monitoringStartAt'|'monitoringEndAt'|'postOpDay'|'state'|'assignedTeamLabel'|'priority'|'freshness'|'version'|'consentStatus'> & {hasSchedule:boolean}

const scenarios: readonly [Priority,Freshness,number,number|null,EpisodeState][]=[
  ['red','stale',5,780,'active'],['yellow','current',3,52,'active'],['red','current',2,74,'active'],['yellow','current',6,34,'active'],
  ['unknown','missing',1,null,'active'],['green','current',4,39,'active'],['yellow','stale',7,900,'active'],['green','current',8,92,'active'],
  ['unknown','unknown',2,85,'active'],['green','current',5,70,'active'],['green','current',9,40,'active'],['green','current',1,58,'active'],
  ['green','current',15,1510,'completed'],['unknown','missing',16,null,'archived'],['green','current',5,89,'active']
]
const dayText=(n:number)=>String(n).padStart(3,'0')
export const taskKinds:TaskKind[]=['vitals','pain','rehab','consultation']
const labels:Record<string,string>={
  'ACL Ward':'Wad ACL','Other Ward':'Wad lain','ACL reconstruction':'Rekonstruksi ACL','Simulated baseline record':'Rekod garis dasar simulasi',
  'Motion reported':'Pergerakan dilaporkan','Reading unavailable':'Bacaan tidak tersedia','Device signal lost':'Isyarat peranti hilang',
  'Heart rate':'Kadar denyutan jantung','Pain score':'Skor kesakitan','Temperature':'Suhu','log-odds':'log-odds',
  'Ward clinician':'Pegawai klinikal wad','Research nurse':'Jururawat penyelidikan','Assigned surgeon':'Pakar bedah bertugas'
}
export function fixtureText(value:string,lang:'en'|'ms') {
  if(lang==='en') return value
  if(/^Patient A\d{2}$/.test(value)) return value.replace('Patient','Pesakit')
  return labels[value]??value
}

function observe(index:number,ep:EpisodeRecord,age:number):Observation[]{
  const n=Math.max(3,Math.min(15,(ep.postOpDay??1)*2))
  const intervals=[0,181,411,903,1139,1462,1762,2204,2675,2915,3360,3775,4072,4363,4778]
  return intervals.slice(0,n).map((gap,j)=>{
    const measuredAt=back(age+gap)
    const flagged=j===2
    const values:Partial<Record<VitalKey,number|null>>={
      spo2:index===1&&j===0?91:96+(index+j)%4, temperature:Number((36.5+((index+j)%8)/10).toFixed(1)),
      systolicBp:112+(index*3+j*2)%29, diastolicBp:67+(index+j*3)%19, heartRate:70+(index+j*2)%20,
      painNrs:index===1&&j===0?7:(index+j)%6
    }
    if(index===3&&j===0) values.heartRate=124
    if(j===1) values.temperature=null
    if(index===9&&j===0) values.spo2=null
    if(index===6&&j===0) values.painNrs=0
    const measurements:Observation['measurements']={}
    for(const [key,v] of Object.entries(values)){
      const k=key as VitalKey
      const quality:Measurement['quality']=v===null?'missing':flagged&&k==='spo2'?'flagged':j===3&&k==='heartRate'?'invalid':'valid'
      measurements[k]={value:v,unit:units[k],measuredAt,quality,source:k==='painNrs'?'manual':'device',qualityReason:quality==='flagged'?'Motion reported':quality==='missing'?'Reading unavailable':quality==='invalid'?'Device signal lost':null}
    }
    const obs:Observation={id:ep.id+'-o'+(n-j),episodeId:ep.id,measuredAt,receivedAt:back(age+gap-2),measurements,symptoms:{fever:false,shortnessOfBreath:index===1&&j===0,chestPain:null,feelingUnwell:j===1,calfPain:index===4&&j===0,dressingStain:j%3===0?null:false}}
    observationSchema.parse(obs)
    return obs
  }).reverse()
}

// A versioned fictional slot manifest for one episode. Each line supplies its dates, times and recorded statuses.
// C completed, L late completion, M missed, U unknown, D due, F future, X cancelled.
const slots42=[
  ['12-01','08C 12C 18L 22C'],['12-02','08C 12C 18M 22C'],['12-03','08C 12L 18C 22C'],['12-04','08C 12C 18U 22C'],
  ['12-05','08C 12M 18C 22C'],['12-06','08D 12F 18F 22F'],['12-07','08F 12F 18F 22F'],
  ['12-08','08F 18F'],['12-09','08F 18F'],['12-10','08F 18F'],['12-11','08F 18F'],['12-12','08F 18F'],['12-13','08F 18F'],['12-14','08F 18F']
]
const slotTypes:Record<string,[TaskStatus,boolean,number|null]>={C:['completed',true,0],L:['late',true,23],M:['missed',true,null],U:['unknown',true,null],D:['due',true,null],F:['upcoming',false,null],X:['cancelled',false,null]}
function slots(index:number,ep:EpisodeRecord):ScheduledTask[]{
  if(!ep.hasSchedule)return []
  const tasks:ScheduledTask[]=[]
  function add(kind:TaskKind,dueAt:string,code:string){
    const [status,eligible,delay]=slotTypes[code]
    tasks.push({id:ep.id+'-slot-'+(tasks.length+1),episodeId:ep.id,kind,dueAt,completedAt:delay===null?null:new Date(Date.parse(dueAt)+delay*60000).toISOString(),status,eligible,scheduleVersion:index===1?'DEMO-slots42/v1':'DEMO-slots/v1'})
  }
  if(index===1){
    for(const [day,items] of slots42) for(const item of items.split(' ')) add('vitals',stamp('2026-'+day,item.slice(0,2)+':00'),item[2])
  } else {
    for(const [age,code] of (index===12?[[-80,'F']]:[[530,'C'],[185,index%3===0?'M':'L'],[60,'C'],[-140,'F']]) as [number,string][]) add('vitals',back(age),code)
  }
  for(const kind of ['pain','rehab','consultation'] as const){
    if(index!==12)add(kind,back(95),kind==='rehab'?'U':kind==='consultation'?'X':'C')
    add(kind,back(-260),'F')
  }
  return tasks
}

export function seedClinical(){
  const episodes:EpisodeRecord[]=[]
  const observations:Observation[]=[]
  const tasks:ScheduledTask[]=[]
  const predictions=new Map<string,Prediction>()
  const baselines=new Map<string,BaselineOrRange[]>()
  for(const [i,[priority,freshness,postOpDay,age,state]] of scenarios.entries()){
    const index=i+1
    const surgeryDate=back(postOpDay*1440).slice(0,10)
    const ep:EpisodeRecord={id:'ep-'+dayText(index),studyId:'DEMO-'+dayText(index),displayLabel:'Patient A'+String(index).padStart(2,'0'),procedure:'ACL reconstruction',surgeryDate,
      monitoringStartAt:stamp(surgeryDate,'08:00'),monitoringEndAt:new Date(Date.parse(stamp(surgeryDate,'22:00'))+13*86400000).toISOString(),postOpDay,state,
      assignedTeamLabel:index===15?'Other Ward':'ACL Ward',priority,freshness,consentStatus:'recorded',hasSchedule:index!==5&&index!==14,version:'1'}
    episodes.push(ep)
    const rows=age===null?[]:observe(index,ep,age)
    observations.push(...rows); tasks.push(...slots(index,ep))
    const latest=rows.at(-1)
    const mode=index===2?'active':index%2===1?'silent':'unavailable'
    predictions.set(ep.id,predictionSchema.parse(mode==='active'&&latest?{mode,observationId:latest.id,predictedAt:back(age!-3),horizonHours:24,probability:0.23,modelVersion:'DEMO-XGB/0.1',outputSpace:'log-odds',simulated:true,
      contributors:[{featureLabel:'Heart rate',inputValue:latest.measurements.heartRate?.value,inputUnit:'bpm',contribution:0.22},{featureLabel:'Pain score',inputValue:latest.measurements.painNrs?.value,inputUnit:'/10',contribution:0.13},{featureLabel:'Temperature',inputValue:latest.measurements.temperature?.value,inputUnit:'°C',contribution:-0.07}]}:{mode,reasonCode:mode==='silent'?'study_silent':'no_model'}))
    if(index===2)baselines.set(ep.id,[{key:'heartRate',unit:'bpm',baseline:74,baselineAt:stamp(surgeryDate,'07:00'),lower:null,upper:null,source:'Simulated baseline record',policyVersion:'DEMO-BL/1'}])
  }
  const alerts:Alert[]=[]
  function alert(index:number,epIndex:number,priority:Alert['priority'],layer:Alert['layer'],state:Alert['state'],age:number,due:number|null,en:string,ms:string,rule:string|null){
    const ep=episodes[epIndex-1]
    const observation=observations.filter(o=>o.episodeId===ep.id&&o.measuredAt<=back(age)).at(-1)
    alerts.push({id:'al-'+dayText(index),episodeId:ep.id,priority,layer,state,createdAt:back(age),dueAt:due===null?null:back(due),acknowledgedAt:state==='open'?null:back(age-8),resolvedAt:state==='resolved'?back(age-20):null,observationId:observation?.id??null,triggerSummary:en,triggerSummaryMs:ms,ruleCode:rule,policyVersion:'DEMO-policy/1',prediction:layer==='ai'?predictions.get(ep.id)??null:null,assigneeLabel:state==='open'?null:'Ward clinician',allowedActions:[],version:'1'})
  }
  alert(1,1,'red','rule','open',777,759,'Oxygen saturation recorded at 91%','Ketepuan oksigen direkodkan pada 91%','DEMO-O2')
  alert(2,1,'yellow','rule','acknowledged',776,740,'Pain score recorded at 7/10','Skor kesakitan direkodkan pada 7/10','DEMO-PAIN')
  alert(3,2,'yellow','ai','open',49,-8,'Simulated 24-hour model signal','Isyarat model 24 jam simulasi',null)
  alert(4,3,'red','rule','open',71,48,'Heart rate recorded at 124 bpm','Kadar denyutan jantung direkodkan pada 124 bpm','DEMO-HR')
  alert(5,4,'yellow','rule','in_review',31,null,'Calf pain reported','Sakit betis dilaporkan','DEMO-SYM')
  alert(6,7,'yellow','rule','escalated',895,840,'Scheduled observation missed','Pemerhatian berjadual terlepas','DEMO-SLOT')
  alert(7,6,'yellow','rule','resolved',560,530,'Earlier check-in flagged for review','Daftar masuk terdahulu ditandai untuk semakan','DEMO-CHECK')
  alert(8,15,'yellow','rule','open',85,50,'Scheduled review','Semakan berjadual','DEMO-CHECK')
  return {episodes,observations,tasks,predictions,baselines,alerts}
}
