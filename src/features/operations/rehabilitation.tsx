'use client';
import { useState } from 'react';
import { Archive, Clapperboard, CirclePlay, Pencil, Plus, Search, Send } from 'lucide-react';
import { listEpisodes } from '@/features/clinical';
import { useWorkspace } from '@/lib/workspace';
import { operations as api, validateMedia } from './service';
import { Badge, Empty, Heading, Modal, Preview, SaveForm, issue, stamp, value, videoDescription, videoTitle, word } from './common';
import type { Video, Language } from './records';

export function AssignVideo({initialVideo,episodeId,close,done}:{initialVideo?:Video;episodeId?:string;close:()=>void;done:()=>void}) {
  const {t}=useWorkspace();
  const [videoId,setVideoId]=useState(initialVideo?.id??'');
  const [target,setTarget]=useState(episodeId??'');
  const choices=api.videos().filter(v=>v.status==='published');
  const episodes=listEpisodes().filter(e=>e.state==='active');
  const selected=choices.find(v=>v.id===videoId);
  const ep=episodes.find(e=>e.id===target);
  return <Modal title={t('Assign video','Tugaskan video')} description={t('Confirm the episode and published resource.','Sahkan episod dan bahan yang diterbitkan.')} close={close}>
    <SaveForm label={t('Confirm assignment','Sahkan tugasan')} close={close} done={done} onSave={()=>{
      if(!selected||!ep)throw new Error('INVALID_FIELDS');api.assign(selected.id,ep.id,initialVideo?.version??selected.version);
    }}>
      <label>{t('Instructional video','Video panduan')}<select required value={videoId} disabled={!!initialVideo} onChange={e=>setVideoId(e.target.value)}>
        <option value="">{t('Choose a video','Pilih video')}</option>{choices.map(v=><option key={v.id} value={v.id}>{videoTitle(v,t)}</option>)}</select></label>
      <label>{t('Patient episode','Episod pesakit')}<select required value={target} disabled={!!episodeId} onChange={e=>setTarget(e.target.value)}>
        <option value="">{t('Choose an episode','Pilih episod')}</option>{episodes.map(e=><option key={e.id} value={e.id}>{e.studyId} · {e.displayLabel}</option>)}</select></label>
    </SaveForm>
  </Modal>;
}
function EditVideo({video,done,close}:{video?:Video;close:()=>void;done:()=>void}) {
  const {t}=useWorkspace();const [file,setFile]=useState<File|null>(null);const [error,setError]=useState('');
  return <Modal title={video?t('Edit video','Sunting video'):t('Add video','Tambah video')} description={t('Save a local instructional resource for this synthetic session.','Simpan bahan panduan setempat untuk sesi sintetik ini.')} close={close}>
    <SaveForm label={video?t('Save changes','Simpan perubahan'):t('Save draft','Simpan draf')} done={done} close={close} onSave={d=>{
      const values={title:value(d,'title'),description:value(d,'description'),language:value(d,'language') as Language};
      if(error)throw new Error('MEDIA_INVALID');
      if(video)api.editVideo(video.id,video.version,values,file??undefined);
      else if(file)api.createVideo(values,file);else throw new Error('MEDIA_INVALID');
    }}>
      <label>{t('Title','Tajuk')}<input name="title" required maxLength={100} defaultValue={video?.title}/></label>
      <label>{t('Description','Penerangan')}<textarea name="description" required rows={3} maxLength={600} defaultValue={video?.description}/></label>
      <label>{t('Video language','Bahasa video')}<select name="language" defaultValue={video?.language??'en'}>{['en','ms','other'].map(l=><option key={l} value={l}>{word(l,t)}</option>)}</select></label>
      <label>{video?t('Replace local file (optional)','Ganti fail setempat (pilihan)'):t('Local video file','Fail video setempat')}<input type="file" required={!video} accept="video/mp4,video/webm" onChange={e=>{
        const selected=e.currentTarget.files?.[0];setError('');setFile(null);
        if(selected)try{validateMedia(selected);setFile(selected);}catch(err){setError(issue(err,t));e.currentTarget.value='';}
      }}/><small>MP4 / WebM · 64 MiB {t('maximum','maksimum')}</small></label>
      {error&&<p className="ops-error" role="alert">{error}</p>}{file&&<Preview file={file}/>}
    </SaveForm>
  </Modal>;
}
type Mode = {kind:'detail'|'edit'|'assign'|'archive'|'publish';video:Video}|{kind:'add'};
export function Rehabilitation(){
  const {t,lang,role,degraded,refresh}=useWorkspace();
  const [query,setQuery]=useState('');const [filter,setFilter]=useState('all');const [mode,setMode]=useState<Mode|null>(null);
  const [notice,setNotice]=useState('');const writable=role==='surgeon'||role==='research_nurse';
  const videos=api.videos();const allAssignments=api.assignments();
  const list=videos.filter(v=>(filter==='all'||v.status===filter) && (videoTitle(v,t)+' '+videoDescription(v,t)).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const close=()=>setMode(null);
  const done=(message:string)=>{setNotice(message);close();void refresh();};
  return <div className="ops-page">
    <Heading title={t('Rehabilitation','Rehabilitasi')} sub={t('Manage instructional videos and patient assignments.','Urus video panduan dan tugasan pesakit.')}>
      {writable&&<button className="btn primary" disabled={degraded} onClick={()=>setMode({kind:'add'})}><Plus size={16}/>{t('Add video','Tambah video')}</button>}
    </Heading>
    <section className="panel ops-panel"><div className="ops-section"><div className="ops-icon-title"><Clapperboard size={18}/><h2>{t('Video library','Pustaka video')}</h2></div><span className="ops-count">{videos.length} {t('resources','bahan')}</span></div>
      <div className="ops-toolbar"><label className="ops-search"><Search size={16}/><input aria-label={t('Search videos','Cari video')} type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('Search videos…','Cari video…')}/></label>
        <select aria-label={t('Publication status','Status penerbitan')} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">{t('All statuses','Semua status')}</option>
          {['published','draft','archived'].map(s=><option key={s} value={s}>{word(s,t)}</option>)}</select></div>
      <div className="table-wrap"><table className="ops-table"><thead><tr>{[t('Video','Video'),t('Language','Bahasa'),t('Status','Status'),t('Assignments','Tugasan'),t('Updated','Dikemas kini')].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{list.map(v=><tr key={v.id}><td><button className="ops-resource" onClick={()=>setMode({kind:'detail',video:v})}>
          <span className={'ops-thumb tone-'+v.language}><CirclePlay size={24} strokeWidth={1.5}/>{v.durationSeconds!==null&&<small>{Math.floor(v.durationSeconds/60)}:{String(v.durationSeconds%60).padStart(2,"0")}</small>}</span><span><strong>{videoTitle(v,t)}</strong><small>{videoDescription(v,t)}</small></span></button></td>
          <td>{word(v.language,t)}</td><td><Badge value={v.status}/></td><td>{allAssignments.filter(a=>a.videoId===v.id).length}</td><td>{stamp(v.updatedAt,lang)}</td></tr>)}</tbody></table></div>
      {!list.length&&<Empty>{t('No videos match these filters.','Tiada video sepadan dengan penapis ini.')}</Empty>}
    </section>
    <p className="ops-notice" role="status">{notice}</p>
    {mode?.kind==='add'&&<EditVideo done={()=>done(t('Video draft saved.','Draf video disimpan.'))} close={close}/>}
    {mode?.kind==='edit'&&<EditVideo video={mode.video} done={()=>done(t('Video updated.','Video dikemas kini.'))} close={close}/>}
    {mode?.kind==='assign'&&<AssignVideo initialVideo={mode.video} done={()=>done(t('Video assigned.','Video ditugaskan.'))} close={close}/>}
    {mode?.kind==='detail'&&<Modal title={videoTitle(mode.video,t)} description={videoDescription(mode.video,t)} close={close}>
      <div className="ops-meta"><Badge value={mode.video.status}/><span>{word(mode.video.language,t)}</span><span>{mode.video.durationSeconds===null?t('Duration unavailable','Tempoh tidak tersedia'):mode.video.durationSeconds+' '+t('seconds','saat')}</span></div>
      <Preview file={api.media(mode.video.id)} seed={!api.media(mode.video.id)}/>
      {writable&&mode.video.status!=='archived'&&<div className="ops-actions">
        <button className="btn" disabled={degraded} onClick={()=>setMode({kind:'edit',video:mode.video})}><Pencil size={14}/>{t('Edit','Sunting')}</button>
        <button className="btn" disabled={degraded} onClick={()=>setMode({kind:'archive',video:mode.video})}><Archive size={14}/>{t('Archive','Arkibkan')}</button>
        <button className="btn primary" disabled={degraded} onClick={()=>setMode({kind:mode.video.status==='draft'?'publish':'assign',video:mode.video})}><Send size={14}/>{mode.video.status==='draft'?t('Publish','Terbitkan'):t('Assign video','Tugaskan video')}</button>
      </div>}
    </Modal>}
    {(mode?.kind==='archive'||mode?.kind==='publish')&&<Modal title={mode.kind==='archive'?t('Archive video','Arkibkan video'):t('Publish video','Terbitkan video')} description={videoTitle(mode.video,t)} close={close}>
      <SaveForm close={close} done={()=>done(t('Publication status updated.','Status penerbitan dikemas kini.'))} label={t('Confirm','Sahkan')} onSave={()=>api.setPublication(mode.video.id,mode.video.version,mode.kind==='archive'?'archived':'published')}>
        <p>{mode.kind==='archive'?t('Existing assignments retain their history. Archiving closes this video to new assignments.','Sejarah tugasan sedia ada dikekalkan. Pengarkiban menutup video ini kepada tugasan baharu.'):t('This video will be available for assignment to active episodes.','Video ini akan tersedia untuk ditugaskan kepada episod aktif.')}</p>
      </SaveForm>
    </Modal>}
  </div>;
}

