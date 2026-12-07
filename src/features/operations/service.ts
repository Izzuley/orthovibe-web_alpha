import { z } from 'zod';
import { getEpisode, listEpisodes, clinicalReport } from '@/features/clinical';
import { requireRole, assertWritable, writeEvent, getAudit, now, onReset, staffRoles } from '@/lib/runtime';
import { seeds, type Video, type Metadata, type Scope, type Assignment, type Booking, type Appointment, type AppointmentStatus, type Staff, type StaffInput } from './records';

let store = seeds();
onReset(() => { store = seeds(); });
const allowedRead = () => requireRole('research_nurse','surgeon','pi');
const clinicalWrite = () => { requireRole('research_nurse','surgeon'); assertWritable(); };
function fail(code:string):never { throw new Error(code); }
function parse<T>(schema:z.ZodType<T>,value:unknown):T {
  const result=schema.safeParse(value);
  return result.success ? result.data : fail('INVALID_FIELDS');
}
const text = (length:number) => z.string().trim().min(1).max(length);
const metadata = z.object({title:text(100),description:text(600),language:z.enum(['en','ms','other'])});
const staffInput = z.object({name:text(80),role:z.enum(staffRoles),team:text(60)});
const checkedNote = (value:string) => parse(text(500),value);
function find<T extends {id:string}>(rows:T[],id:string):T { return rows.find(item=>item.id===id) ?? fail('NOT_FOUND'); }
function expectVersion(row:{version:number},expected:number) { if (row.version!==expected) fail('CONFLICT'); }
function activeEpisode(id:string) { const episode=getEpisode(id); if (!episode || episode.state!=='active') fail('EPISODE_INACTIVE'); return episode; }
function scopedEpisodes(id?:string) {
  allowedRead();
  const all=listEpisodes();
  if(id && !all.some(e=>e.id===id)) fail('NOT_FOUND');
  return new Set(all.filter(e=>!id || e.id===id).map(e=>e.id));
}
export const fileLimit = 64 * 1024 * 1024;
export function validateMedia(file:Pick<File,'type'|'size'>) {
  if(!['video/mp4','video/webm'].includes(file.type) || !Number.isFinite(file.size) || file.size<=0 || file.size>fileLimit) fail('MEDIA_INVALID');
}
export function toMYT(iso:string) {
  const ms=Date.parse(iso);
  if(!Number.isFinite(ms)) fail('TIME_INVALID');
  return new Date(ms+8*3600000).toISOString().slice(0,16);
}
export function fromMYT(local:string) {
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) fail('TIME_INVALID');
  const ms=Date.parse(local+':00+08:00');
  if(!Number.isFinite(ms)) fail('TIME_INVALID');
  const iso=new Date(ms).toISOString();
  if(toMYT(iso)!==local) fail('TIME_INVALID');
  return iso;
}
function slot(startAt:string,endAt:string,episodeId:string,clinicianId:string,exceptId?:string) {
  const inst=z.string().datetime({offset:true});
  if(!inst.safeParse(startAt).success || !inst.safeParse(endAt).success) fail('TIME_INVALID');
  const start=Date.parse(startAt), end=Date.parse(endAt);
  if(end<=start || start<Date.parse(now())) fail('TIME_INVALID');
  if(store.appointments.some(a=>a.id!==exceptId && a.status==='scheduled' &&
    (a.clinicianId===clinicianId || a.episodeId===episodeId) &&
    Date.parse(a.startAt)<end && Date.parse(a.endAt)>start)) fail('OVERLAP');
  return {startAt:new Date(start).toISOString(),endAt:new Date(end).toISOString()};
}
function appointment(id:string) {
  const row=find(store.appointments,id);
  if(!scopedEpisodes().has(row.episodeId)) fail('NOT_FOUND');
  return row;
}
function validScope(scope:Scope) {
  fromMYT(scope.from+'T00:00'); fromMYT(scope.to+'T00:00');
  if(scope.from>scope.to) fail('DATE_RANGE');
}
function report(scope:Scope) {
  const user=requireRole('pi','data_manager','research_nurse','surgeon');
  validScope(scope);
  if(user.role==='data_manager' && scope.episodeId) fail('FORBIDDEN');
  return clinicalReport(scope);
}
export type Report = ReturnType<typeof report>;
export interface CareService {
  videos():Video[];
  media(id:string): File|null;
  createVideo(input:Metadata,file:File):Video;
  editVideo(id:string,version:number,input:Metadata,file?:File):Video;
  setPublication(id:string,version:number,status:'published'|'archived'):Video;
  assignments(episodeId?:string):Assignment[];
  assign(videoId:string,episodeId:string,version:number):Assignment;
  clinicians():{id:string;name:string}[];
  consultations(episodeId?:string):Appointment[];
  schedule(input:Booking):Appointment;
  reschedule(id:string,version:number,change:{startAt:string;endAt:string;reason:string}):Appointment;
  finishAppointment(id:string,version:number,status:Exclude<AppointmentStatus,'scheduled'>,note:string):Appointment;
  history(id:string):ReturnType<typeof getAudit>;
  report(scope:Scope):Report;
  exportReport(scope:Scope):string;
  staff():Staff[];
  createStaff(input:StaffInput):Staff;
  updateStaff(id:string,version:number,input:StaffInput & {active:boolean}):Staff;
}
export const operations:CareService={
  videos() { allowedRead(); return store.videos.map(v=>({...v})); },
  media(id) { allowedRead(); find(store.videos,id); return store.media.get(id)??null; },
  createVideo(input,file) {
    clinicalWrite(); const values=parse(metadata,input); if(!file) fail('MEDIA_INVALID'); validateMedia(file);
    const row:Video={...values,id:'video-'+(store.videos.length+1),status:'draft',version:1,updatedAt:now(),durationSeconds:null};
    store.videos.unshift(row); store.media.set(row.id,file); writeEvent('video',row.id,'created'); return {...row};
  },
  editVideo(id,version,input,file) {
    clinicalWrite(); const row=find(store.videos,id); expectVersion(row,version);
    if(row.status==='archived') fail('PUBLICATION_INVALID');
    const values=parse(metadata,input); if(file) validateMedia(file);
    if(row.title!==values.title) delete row.titleMs;
    if(row.description!==values.description) delete row.descriptionMs;
    Object.assign(row,values,{updatedAt:now(),version:version+1});
    if(file){store.media.set(id,file);row.durationSeconds=null;}
    writeEvent('video',id,'edited'); return {...row};
  },
  setPublication(id,version,status) {
    clinicalWrite(); const row=find(store.videos,id); expectVersion(row,version);
    if(row.status==='archived' || !['published','archived'].includes(status) || (status==='published' && row.status!=='draft')) fail('PUBLICATION_INVALID');
    Object.assign(row,{status,version:version+1,updatedAt:now()}); writeEvent('video',id,status); return {...row};
  },
  assignments(episodeId) { const ids=scopedEpisodes(episodeId); return store.assignments.filter(a=>ids.has(a.episodeId)).map(a=>({...a})); },
  assign(videoId,episodeId,version) {
    clinicalWrite(); activeEpisode(episodeId); const video=find(store.videos,videoId); expectVersion(video,version);
    if(video.status!=='published') fail('PUBLICATION_INVALID');
    if(store.assignments.some(a=>a.videoId===videoId && a.episodeId===episodeId)) fail('DUPLICATE_ASSIGNMENT');
    const row:Assignment={id:'assignment-'+(store.assignments.length+1),videoId,episodeId,assignedAt:now(),viewedAt:null,completedAt:null,status:'assigned'};
    store.assignments.unshift(row); writeEvent('assignment',row.id,'assigned',videoId+' · '+episodeId); return {...row};
  },
  clinicians() {
    const user=allowedRead(); return store.staff.filter(s=>s.active && ['research_nurse','surgeon'].includes(s.role) && (user.role==='pi' || user.team===s.team)).map(s=>({id:s.id,name:s.name}));
  },
  consultations(episodeId) {
    const ids=scopedEpisodes(episodeId); return store.appointments.filter(a=>ids.has(a.episodeId)).map(a=>({...a})).sort((a,b)=>a.startAt.localeCompare(b.startAt));
  },
  schedule(input) {
    clinicalWrite(); const episode=activeEpisode(input.episodeId);
    const clinician=find(store.staff,input.clinicianId);
    if(!clinician.active || !['research_nurse','surgeon'].includes(clinician.role) || clinician.team!==episode.assignedTeamLabel) fail('CLINICIAN_UNAVAILABLE');
    const dates=slot(input.startAt,input.endAt,input.episodeId,input.clinicianId);
    const note=parse(z.string().trim().max(500),input.note);
    const row:Appointment={...dates,note,episodeId:input.episodeId,clinicianId:clinician.id,clinicianLabel:clinician.name,
      id:'appointment-'+(store.appointments.length+1),version:1,status:'scheduled',reason:'',outcome:'',joinAvailable:false};
    store.appointments.push(row); writeEvent('consultation',row.id,'scheduled',row.startAt+' / '+row.endAt); return {...row};
  },
  reschedule(id,version,change) {
    clinicalWrite(); const row=appointment(id); expectVersion(row,version); activeEpisode(row.episodeId);
    if(row.status!=='scheduled') fail('STATE_INVALID');
    const clinician=find(store.staff,row.clinicianId);
    if(!clinician.active || !['surgeon','research_nurse'].includes(clinician.role) || clinician.team!==getEpisode(row.episodeId)?.assignedTeamLabel) fail('CLINICIAN_UNAVAILABLE');
    const reason=checkedNote(change.reason);
    const dates=slot(change.startAt,change.endAt,row.episodeId,row.clinicianId,id);
    const summary=row.startAt+' / '+row.endAt+' → '+dates.startAt+' / '+dates.endAt+' · '+reason;
    Object.assign(row,dates,{reason,version:version+1});
    writeEvent('consultation',id,'rescheduled',summary); return {...row};
  },
  finishAppointment(id,version,status,note) {
    clinicalWrite(); const row=appointment(id); expectVersion(row,version);
    if(row.status!=='scheduled' || !['completed','cancelled','no_show'].includes(status)) fail('STATE_INVALID');
    if(status!=='cancelled' && row.startAt>now()) fail('APPOINTMENT_FUTURE');
    const summary = status==='no_show' ? parse(z.string().trim().max(500),note) : checkedNote(note);
    Object.assign(row,{status,version:version+1,[status==='cancelled'?'reason':'outcome']:summary});
    writeEvent('consultation',id,status,summary); return {...row};
  },
  history(id) { appointment(id); return getAudit('consultation',id); },
  report,
  exportReport(scope) {
    requireRole('pi','data_manager'); assertWritable(); const result=report(scope);
    const rows:(string|number|null)[][]=[
      ['Synthetic operational report','From (MYT)','To (MYT)'],['Window',scope.from,scope.to],
      ['Episode scope',scope.episodeId?'One authorized episode':'All authorized episodes'],
      ['Episodes (snapshot)','Active','Completed','Archived'],['Count',result.active,result.completed,result.archived],
      ['Alerts created','Red','Yellow','Rule','AI'],['Count',result.red,result.yellow,result.rule,result.ai],
      ['Acknowledged alerts','Total minutes to acknowledgement'],[result.acknowledged,result.totalAckMinutes],
      ['Task','Completed','Eligible','Late','Missed','Unknown','Schedule version'],
      ...result.adherence.map(a=>[a.kind,a.completed,a.eligible,a.late,a.missed,a.unknown,a.scheduleVersion]),
      ['Episodes without schedule',result.unreportedSchedules],['MYT day','Observations','New alerts'],
      ...result.daily.map(d=>[d.day,d.observations,d.alerts]),['Adjudicated outcomes','Unavailable'],
    ];
    const csv=rows.map(row=>row.map(cell=>'"'+String(cell??'Unavailable').replaceAll('"','""')+'"').join(',')).join('\r\n');
    writeEvent('report','aggregate','exported',scope.from+' / '+scope.to); return csv;
  },
  staff() { requireRole('administrator','pi'); return store.staff.map(s=>({...s})); },
  createStaff(input) {
    requireRole('administrator'); assertWritable(); const values=parse(staffInput,input);
    const row:Staff={...values,id:'member-'+(store.staff.length+1),active:true,version:1};
    store.staff.push(row); writeEvent('staff',row.id,'created',row.role+' · '+row.team); return {...row};
  },
  updateStaff(id,version,input) {
    const user=requireRole('administrator'); assertWritable(); if(user.userId===id) fail('SELF_EDIT');
    const row=find(store.staff,id); expectVersion(row,version);
    const values=parse(staffInput.extend({active:z.boolean()}),input);
    Object.assign(row,values,{version:version+1}); writeEvent('staff',id,'updated',row.role+' · '+(row.active?'active':'inactive')+' · '+row.team); return {...row};
  },
};
