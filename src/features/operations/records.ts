import type { Role } from '@/lib/runtime';

export type Language = 'en' | 'ms' | 'other';
export type Publication = 'draft' | 'published' | 'archived';
export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled' | 'no_show';
export type StaffRole = Exclude<Role, 'patient'>;
export interface Metadata { title: string; description: string; language: Language }
export interface Video extends Metadata {
  id: string; status: Publication; updatedAt: string; durationSeconds: number | null;
  version: number; titleMs?: string; descriptionMs?: string;
}
export interface Assignment {
  id: string; episodeId: string; videoId: string; assignedAt: string; viewedAt: string | null;
  completedAt: string | null; status: 'assigned' | 'viewed' | 'completed' | 'unknown';
}
export interface Booking { episodeId: string; clinicianId: string; startAt: string; endAt: string; note: string }
export interface Appointment extends Booking {
  id: string; version: number; status: AppointmentStatus; reason: string; outcome: string;
  clinicianLabel: string; joinAvailable: false;
}
export interface StaffInput { name: string; role: StaffRole; team: string }
export interface Staff extends StaffInput { id: string; active: boolean; version: number }
export interface Scope { from: string; to: string; episodeId?: string }

export function seeds() {
  const titles: [string, string, string, string, Language, Publication][] = [
    ['Recovery journal orientation','Pengenalan jurnal pemulihan','A guide to the layout of the recovery journal.','Panduan susun atur jurnal pemulihan.','en','published'],
    ['Rehabilitation library tour','Lawatan pustaka rehabilitasi','Finding assigned materials in the patient library.','Mencari bahan yang ditugaskan dalam pustaka pesakit.','ms','published'],
    ['Preparing for a video visit','Persediaan untuk lawatan video','An introduction to the consultation agenda.','Pengenalan kepada agenda konsultasi.','en','published'],
    ['Recording a session','Merekod sesi','A walkthrough of the session log.','Panduan log sesi.','en','draft'],
    ['Patient portal introduction','Pengenalan portal pesakit','An earlier version of the portal orientation.','Versi terdahulu pengenalan portal.','ms','archived'],
  ];
  const videos:Video[]=titles.map(([title,titleMs,description,descriptionMs,language,status],i)=>({
    id:'video-'+(i+1),title,titleMs,description,descriptionMs,language,status,durationSeconds:4,
    updatedAt:'2026-12-0'+(5-i)+'T01:30:00.000Z',version:1,
  }));
  const assignments:Assignment[]=[
    ['ep-001','video-2','viewed'],['ep-002','video-1','completed'],['ep-003','video-1','assigned'],
    ['ep-004','video-3','unknown'],['ep-013','video-5','completed'],
  ].map(([episodeId,videoId,state],i)=>({
    id:'assignment-'+(i+1),episodeId,videoId,assignedAt:'2026-12-01T02:00:00.000Z',
    viewedAt:['completed','viewed'].includes(state)?'2026-12-02T01:00:00.000Z':null,
    completedAt:state==='completed'?'2026-12-02T02:00:00.000Z':null,status:state as Assignment['status'],
  }));
  const staff:Staff[]=[
    {id:'clin-hana',name:'Dr Hana',role:'surgeon',team:'ACL Ward',active:true,version:1},
    {id:'clin-afiqa',name:'Nurse Afiqa',role:'research_nurse',team:'ACL Ward',active:true,version:1},
    {id:'staff-administrator',name:'Workspace admin',role:'administrator',team:'Operations',active:true,version:1},
    {id:'staff-research',name:'Research coordinator',role:'data_manager',team:'Research',active:true,version:1},
    {id:'staff-previous',name:'Former coordinator',role:'research_nurse',team:'ACL Ward',active:false,version:1},
  ];
  const slots:[string,number,string,AppointmentStatus][]=[
    ['ep-001',0,'2026-12-06T05:00','scheduled'],['ep-003',1,'2026-12-06T07:30','scheduled'],
    ['ep-002',0,'2026-12-07T02:00','scheduled'],['ep-005',1,'2026-12-06T00:30','scheduled'],
    ['ep-001',1,'2026-12-04T01:30','completed'],['ep-004',0,'2026-12-05T03:00','no_show'],
    ['ep-003',0,'2026-12-05T00:30','cancelled'],
  ];
  const appointments:Appointment[]=slots.map(([episodeId,idx,start,status],i)=>({
    id:'appointment-'+(i+1),episodeId,clinicianId:staff[idx].id,clinicianLabel:staff[idx].name,
    startAt:start+':00.000Z',endAt:new Date(Date.parse(start+':00.000Z')+1800000).toISOString(),
    note:'',reason:status==='cancelled'?'fixture_cancel':'',outcome:status==='completed'?'fixture_review':'',
    status,version:1,joinAvailable:false,
  }));
  return {videos,assignments,appointments,staff,media:new Map<string,File>()};
}
