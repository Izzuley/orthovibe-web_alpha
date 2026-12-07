'use client';
import { useRef, useState, useEffect, type ReactNode, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useWorkspace } from '@/lib/workspace';
import { myTime } from '@/lib/runtime';
import type { Video } from './records';

type Translator = (english:string,malay:string)=>string;
const words:Record<string,[string,string]>={
  draft:['Draft','Draf'],published:['Published','Diterbitkan'],archived:['Archived','Diarkibkan'],
  scheduled:['Scheduled','Dijadualkan'],completed:['Completed','Selesai'],cancelled:['Cancelled','Dibatalkan'],no_show:['No-show','Tidak hadir'],
  assigned:['Assigned','Ditugaskan'],viewed:['Viewed','Ditonton'],unknown:['Unknown','Tidak diketahui'],
  en:['English','Bahasa Inggeris'],ms:['Malay','Bahasa Melayu'],other:['Other','Lain-lain'],
  research_nurse:['Research nurse','Jururawat penyelidikan'],surgeon:['Surgeon','Pakar bedah'],
  pi:['Principal investigator','Penyelidik utama'],data_manager:['Data manager','Pengurus data'],
  administrator:['Administrator','Pentadbir'],technical_support:['Technical support','Sokongan teknikal'],
  vitals:['Vital signs','Tanda vital'],pain:['Pain','Kesakitan'],rehab:['Rehabilitation','Rehabilitasi'],consultation:['Consultations','Konsultasi'],
  rescheduled:['Rescheduled','Dijadualkan semula'],created:['Created','Dicipta'],updated:['Updated','Dikemas kini'],
  fixture_cancel:['Time changed at request.','Masa diubah atas permintaan.'],fixture_review:['Synthetic visit documented.','Lawatan sintetik direkodkan.'],
  active:['Active','Aktif'],inactive:['Disabled','Dinyahaktifkan'],
};
export const word=(key:string,t:Translator)=>words[key]?t(...words[key]):key;
export const videoTitle=(v:Video,t:Translator)=>t(v.title,v.titleMs??v.title);
export const videoDescription=(v:Video,t:Translator)=>t(v.description,v.descriptionMs??v.description);
export const stamp=(at:string,lang:'en'|'ms')=>myTime(at,lang,true)+' MYT';
export const formatDay=(day:string,lang:'en'|'ms')=>new Intl.DateTimeFormat(lang==='ms'?'ms-MY':'en-GB',{timeZone:'Asia/Kuala_Lumpur',weekday:'short',day:'numeric',month:'short',year:'numeric'}).format(new Date(day+'T04:00:00Z'));
const errors:Record<string,[string,string]>={
  NOT_FOUND:['This record is unavailable.','Rekod ini tidak tersedia.'],FORBIDDEN:['You do not have access to this action.','Anda tidak mempunyai akses untuk tindakan ini.'],
  UNAUTHENTICATED:['Your session has expired. Sign in again.','Sesi anda telah tamat. Log masuk semula.'],
  INVALID_FIELDS:['Complete the required fields and check their lengths.','Lengkapkan medan wajib dan semak panjangnya.'],
  CONFLICT:['The record changed. Close this form and reopen the current record.','Rekod telah berubah. Tutup borang dan buka semula rekod terkini.'],
  UNAVAILABLE:['The service is unavailable. Your change was not saved.','Perkhidmatan tidak tersedia. Perubahan anda belum disimpan.'],
  EPISODE_INACTIVE:['Select an active episode within your team.','Pilih episod aktif dalam pasukan anda.'],
  MEDIA_INVALID:['Select a non-empty MP4 or WebM file up to 64 MiB.','Pilih fail MP4 atau WebM yang berisi dan tidak melebihi 64 MiB.'],
  TIME_INVALID:['Check the date and time. New slots must start in the future and end after the start.','Semak tarikh dan masa. Slot baharu mesti bermula pada masa hadapan dan tamat selepas waktu mula.'],
  DATE_RANGE:['The end date must be on or after the start date.','Tarikh akhir mesti sama atau selepas tarikh mula.'],
  OVERLAP:['The clinician or patient already has a consultation in this interval. Choose another time.','Klinisian atau pesakit sudah mempunyai konsultasi dalam tempoh ini. Pilih masa lain.'],
  CLINICIAN_UNAVAILABLE:['Select an active clinician assigned to the episode team.','Pilih klinisian aktif yang ditugaskan kepada pasukan episod.'],
  PUBLICATION_INVALID:['This action is unavailable for the current publication status.','Tindakan ini tidak tersedia untuk status penerbitan semasa.'],
  DUPLICATE_ASSIGNMENT:['This video is already assigned to this episode.','Video ini telah ditugaskan kepada episod ini.'],
  STATE_INVALID:['This appointment has already been updated. Reopen it to review.','Janji temu ini telah dikemas kini. Buka semula untuk semakan.'],
  APPOINTMENT_FUTURE:['Attendance can be recorded when the appointment has started.','Kehadiran boleh direkodkan apabila janji temu bermula.'],
  SELF_EDIT:['You cannot change your own access.','Anda tidak boleh mengubah akses anda sendiri.'],
};
export function issue(error:unknown,t:Translator) {
  const pair=errors[error instanceof Error?error.message:''];
  return pair?t(...pair):t('The request could not be completed.','Permintaan tidak dapat diselesaikan.');
}
export function Badge({value}:{value:string}) {
  const {t}=useWorkspace();return <span className={'ops-badge ops-'+value}>{word(value,t)}</span>;
}
export function Empty({children}:{children:ReactNode}) { return <p className="ops-empty">{children}</p>; }
export function Heading({title,sub,children}:{title:string;sub:string;children?:ReactNode}) {
  return <header className="page-head ops-heading"><div><h1>{title}</h1><p>{sub}</p></div>{children}</header>;
}
export function Modal({title,description,close,children}:{title:string;description:string;close:()=>void;children:ReactNode}) {
  const {t}=useWorkspace();const previous=useRef<HTMLElement|null>(null);
  return <Dialog.Root open onOpenChange={open=>{if(!open) close();}}>
    <Dialog.Portal><Dialog.Overlay className="ops-overlay"/><Dialog.Content className="ops-modal" onOpenAutoFocus={()=>{previous.current=document.activeElement instanceof HTMLElement?document.activeElement:null;}} onCloseAutoFocus={e=>{if(previous.current?.isConnected){e.preventDefault();previous.current.focus();}}}>
      <div className="ops-modal-head"><Dialog.Title>{title}</Dialog.Title><Dialog.Close className="ops-icon" aria-label={t('Close dialog','Tutup dialog')}><X size={18}/></Dialog.Close></div>
      <Dialog.Description className="ops-description">{description}</Dialog.Description>{children}
    </Dialog.Content></Dialog.Portal></Dialog.Root>;
}
export function SaveForm({onSave,done,close,label,children}:{onSave:(data:FormData)=>void;done:()=>void;close:()=>void;label:string;children?:ReactNode}) {
  const {t,degraded}=useWorkspace();const [error,setError]=useState('');const busy=useRef(false);
  function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(busy.current)return;
    busy.current=true;
    try {onSave(new FormData(e.currentTarget));done();}
    catch(err){setError(issue(err,t));busy.current=false;}
  }
  return <form className="ops-form" onSubmit={submit}>{children}
    {error && <p role="alert" className="ops-error">{error}</p>}
    <div className="ops-footer"><button type="button" className="btn" onClick={close}>{t('Cancel','Batal')}</button><button className="btn primary" type="submit" disabled={degraded}>{label}</button></div>
  </form>;
}
export const value=(d:FormData,key:string)=>String(d.get(key)??'').trim();
const demoPreview=new URL('./demo-preview.mp4',import.meta.url).href;
export function Preview({file,seed=false}:{file:File|null;seed?:boolean}) {
  const {t}=useWorkspace();const ref=useRef<HTMLVideoElement>(null);const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const video=ref.current;if(!video)return;
    const url=file?URL.createObjectURL(file):seed?demoPreview:'';
    if(url){video.src=url;video.load();}
    return ()=>{video.pause();video.removeAttribute('src');video.load();if(file&&url)URL.revokeObjectURL(url);};
  },[file,seed]);
  return <div className="ops-preview"><video ref={ref} controls playsInline preload="metadata" aria-label={t('Local video preview','Pratonton video setempat')} onLoadedMetadata={()=>setFailed(false)} onError={()=>setFailed(true)} />
    <small>{failed?t('This browser could not play the selected video.','Pelayar ini tidak dapat memainkan video yang dipilih.'):seed?t('Four-second synthetic playback sample · Silent','Sampel main balik sintetik empat saat · Tanpa bunyi'):t('Local preview · Stored in this session only','Pratonton setempat · Disimpan dalam sesi ini sahaja')}</small></div>;
}

