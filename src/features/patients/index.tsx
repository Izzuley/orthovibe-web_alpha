"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Archive, ArrowDownAZ, ArrowLeft, Bell, CalendarClock, ChevronRight, ClipboardCheck, FilePenLine, FolderOpen, ListFilter, Plus, Search, UsersRound, X } from "lucide-react";
import Alerts from "@/features/alerts";
import { PatientCare } from "@/features/operations";
import { fixtureText, getEpisode, listEpisodes } from "@/features/clinical";
import type { EpisodeState, EpisodeSummary } from "@/features/clinical";
import { useWorkspace } from "@/lib/workspace";
import { dateText, StateBadge, StatusBadges } from "./display";
import EpisodeDialog from "./episode-dialog";
import Observations from "./observations";
import Overview, { Adherence } from "./overview";
import "./patients.css";

function Registry() {
  const {t,lang,role}=useWorkspace();
  const [query,setQuery]=useState(""),[sort,setSort]=useState("study"),[notice,setNotice]=useState("");
  const params=useSearchParams();
  const states:("all"|EpisodeState)[]=["all","active","completed","archived"];
  const selected=states.find(s=>s===params.get("state"))??"all";
  const records=listEpisodes();
  const search=query.trim().toLocaleLowerCase();
  const matches=records.filter(e=>(selected==="all"||e.state===selected) && [e.studyId,e.id,e.displayLabel,fixtureText(e.displayLabel,lang)].some(s=>s.toLocaleLowerCase().includes(search)))
    .sort((a,b)=>sort==="recent"?(b.surgeryDate??"").localeCompare(a.surgeryDate??"")||a.studyId.localeCompare(b.studyId):sort==="alias"?a.displayLabel.localeCompare(b.displayLabel):a.studyId.localeCompare(b.studyId));
  const stateLabels={all:t("All episodes","Semua episod"),active:t("Active","Aktif"),completed:t("Monitoring completed","Pemantauan selesai"),archived:t("Archived","Diarkibkan")};
  return <div className="pt-root pt-stack"><header className="page-head"><div><h1>{t("Patients","Pesakit")}</h1><p>{t("Manage study episodes and monitoring records.","Urus episod kajian dan rekod pemantauan.")}</p></div>
    {(role==="research_nurse"||role==="surgeon")&&<EpisodeDialog intent="enroll" primary onCommitted={setNotice}><Plus size={16}/>{t("Enroll patient","Daftar pesakit")}</EpisodeDialog>}</header>
    {notice&&<p role="status" className="pt-notice">{notice}</p>}
    <section className="panel pt-section"><div className="pt-section-title"><h2><UsersRound/>{t("Patient registry","Daftar pesakit")}</h2><span>{records.length} {t("episodes","episod")}</span></div>
      <nav className="pt-filters" aria-label={t("Episode state","Status episod")}>{states.map(s=><Link scroll={false} key={s} href={s==="all"?"/patients":"/patients?state="+s} aria-current={s===selected?"page":undefined}>{stateLabels[s]}<span>{s==="all"?records.length:records.filter(e=>e.state===s).length}</span></Link>)}</nav>
      <div className="pt-toolbar"><label className="pt-search"><Search size={17}/><input aria-label={t("Search patients","Cari pesakit")} placeholder={t("Search by alias, study or episode ID","Cari nama samaran, ID kajian atau episod")} value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button className="pt-icon-button" onClick={()=>setQuery("")} aria-label={t("Clear search","Kosongkan carian")}><X size={14}/></button>}</label>
        <label className="pt-sort"><ArrowDownAZ size={16}/><span>{t("Sort","Susun")}</span><select aria-label={t("Sort episodes","Susun episod")} value={sort} onChange={e=>setSort(e.target.value)}><option value="study">{t("Study ID","ID kajian")}</option><option value="alias">{t("Alias","Nama samaran")}</option><option value="recent">{t("Recent surgery","Pembedahan terkini")}</option></select></label></div>
      {matches.length>0?<div className="table-wrap"><table className="pt-registry"><thead><tr><th>{t("Patient / study ID","Pesakit / ID kajian")}</th><th>{t("Procedure / surgery","Prosedur / pembedahan")}</th><th>{t("Monitoring period","Tempoh pemantauan")}</th><th>{t("Episode state","Status episod")}</th><th>{t("Assigned team","Pasukan ditugaskan")}</th><th><span className="pt-sr">{t("Open patient","Buka pesakit")}</span></th></tr></thead><tbody>
        {matches.map(e=><tr key={e.id}><td><Link className="pt-patient-cell" href={"/patients/"+e.id}><span aria-hidden="true" className="pt-avatar">{e.displayLabel.match(/A\d+$/)?.[0]??e.displayLabel.slice(0,2).toUpperCase()}</span><span><strong>{fixtureText(e.displayLabel,lang)}</strong><small>{e.studyId} · {e.id}</small></span></Link></td>
          <td>{fixtureText(e.procedure,lang)}<small>{dateText(e.surgeryDate,lang,true)}</small></td><td>{dateText(e.monitoringStartAt,lang,true)}<small>{t("to","hingga")} {dateText(e.monitoringEndAt,lang,true)}</small></td><td><StateBadge state={e.state}/></td>
          <td>{e.assignedTeamLabel?fixtureText(e.assignedTeamLabel,lang):t("Unassigned","Belum ditugaskan")}</td><td><Link className="pt-open" aria-label={t("Open patient","Buka pesakit")+" "+e.studyId} href={"/patients/"+e.id}><ChevronRight size={16}/></Link></td></tr>)}</tbody></table></div>:
          <div className="pt-empty"><ListFilter size={24}/><strong>{records.length?t("No matching episodes","Tiada episod sepadan"):t("No patient episodes","Tiada episod pesakit")}</strong><p>{records.length?t("Try another alias, ID or episode state.","Cuba nama samaran, ID atau status episod lain."):t("Registered episodes appear here.","Episod berdaftar dipaparkan di sini.")}</p></div>}
      <div className="pt-table-foot">{matches.length} / {records.length} {t("episodes shown","episod dipaparkan")}</div></section></div>;
}
const tabKeys=["overview","observations","alerts","care"] as const;
function PatientWorkspace({episode:e}:{episode:EpisodeSummary}) {
  const {t,lang,role,degraded}=useWorkspace();
  const params=useSearchParams(),tab=tabKeys.find(k=>k===params.get("tab"))??"overview";
  const [notice,setNotice]=useState("");
  const write=role==="research_nurse"||role==="surgeon";
  const tabLabels={overview:t("Overview","Gambaran keseluruhan"),observations:t("Observations","Pemerhatian"),alerts:t("Alerts","Amaran"),care:t("Care","Penjagaan")};
  const base="/patients/"+e.id;
  return <div className="pt-root pt-stack"><Link className="pt-back" href="/patients"><ArrowLeft size={15}/>{t("Patient registry","Daftar pesakit")}</Link>
    <div className="pt-context"><header className="pt-profile"><div className="pt-identity"><div className="pt-name"><h1>{fixtureText(e.displayLabel,lang)}</h1><StateBadge state={e.state}/></div>
      <div className="pt-idline">{e.studyId}<i/> {fixtureText(e.procedure,lang)} <i/> {t("Post-op day","Hari pascaoperasi")} {e.postOpDay??"—"}</div></div>
      <div className="pt-head-actions"><Link className="btn" href={base+"?tab=alerts"} scroll={false}><Bell size={15}/>{t("Review alerts","Semak amaran")}</Link>
        {write && e.state==="active" && (degraded?<button className="btn primary" disabled><CalendarClock size={15}/>{t("Schedule consultation","Jadualkan konsultasi")}</button>:<Link className="btn primary" href={base+"?tab=care&action=schedule"} scroll={false}><CalendarClock size={15}/>{t("Schedule consultation","Jadualkan konsultasi")}</Link>)}</div></header>
      <div className="pt-context-details"><div className="pt-badges"><StatusBadges episode={e}/></div><span>{t("Last reading","Bacaan terakhir")} <b>{dateText(e.lastObservationAt,lang)}</b></span><span>{t("Team","Pasukan")} <b>{e.assignedTeamLabel?fixtureText(e.assignedTeamLabel,lang):t("Unassigned","Belum ditugaskan")}</b></span></div>
      <nav className="pt-tabs" aria-label={t("Patient workspace","Ruang kerja pesakit")}>{tabKeys.map(k=><Link key={k} aria-current={tab===k?"page":undefined} href={base+"?tab="+k} scroll={false}>{tabLabels[k]}{k==="alerts"&&e.openAlertCount>0&&<span>{e.openAlertCount}</span>}</Link>)}</nav></div>
    {notice&&<p role="status" className="pt-notice">{notice}</p>}
    {tab==="overview"&&<><Overview episode={e}/><section className="panel pt-section"><div className="pt-section-title"><h3><FolderOpen/>{t("Episode record","Rekod episod")}</h3></div>
      <dl className="pt-record-grid">{[[t("Surgery date","Tarikh pembedahan"),dateText(e.surgeryDate,lang,true)],[t("Monitoring starts","Mula pemantauan"),dateText(e.monitoringStartAt,lang)],[t("Monitoring ends","Tamat pemantauan"),dateText(e.monitoringEndAt,lang)],[t("Consent and eligibility","Persetujuan dan kelayakan"),t("Recorded","Direkod")]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {write&&e.state!=="archived"&&<div className="pt-record-actions"><EpisodeDialog intent="edit" episode={e} onCommitted={setNotice}><FilePenLine size={15}/>{t("Edit episode","Sunting episod")}</EpisodeDialog>
        {e.state==="active"&&<EpisodeDialog intent="completed" episode={e} onCommitted={setNotice}><ClipboardCheck size={15}/>{t("Complete monitoring","Tamatkan pemantauan")}</EpisodeDialog>}
        <EpisodeDialog intent="archived" episode={e} onCommitted={setNotice}><Archive size={15}/>{t("Archive episode","Arkibkan episod")}</EpisodeDialog></div>}</section></>}
    {tab==="observations"&&<Observations episodeId={e.id}/>}
    {tab==="alerts"&&<Alerts episodeId={e.id}/>}
    {tab==="care"&&<><Adherence episodeId={e.id}/><PatientCare episodeId={e.id}/></>}
  </div>;
}
export default function Patients({id}:{id?:string}) {
  const {t}=useWorkspace();
  if(!id)return <Registry/>;
  const e=getEpisode(id);
  if(!e)return <section className="panel pt-empty"><h1>{t("Patient workspace unavailable","Ruang kerja pesakit tidak tersedia")}</h1><Link href="/patients">{t("Return to registry","Kembali ke daftar")}</Link></section>;
  return <PatientWorkspace key={e.id} episode={e}/>;
}

