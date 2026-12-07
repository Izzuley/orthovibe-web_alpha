"use client";
import Link from "next/link";
import { Activity, ArrowUpRight, Bell, CheckCheck, ClipboardList, CalendarClock } from "lucide-react";
import { fixtureText, getAdherence, getPrediction, listAlertHistory, listAlerts, listObservations, listTasks } from "@/features/clinical";
import type { AdherenceSummary, EpisodeSummary, VitalKey } from "@/features/clinical";
import { UpcomingConsultation } from "@/features/operations";

import { useWorkspace } from "@/lib/workspace";
import { dateText, localized, measurementText, tri } from "./display";
import type { Translate } from "./display";
import { symptomKeys, symptomLabels, vitalLabels } from "./observation-data";

function fraction(summary:AdherenceSummary|null,t:Translate) {
  if(summary?.eligibleDue==null || summary.completed==null)return t("Unavailable","Tiada maklumat");
  if(summary.eligibleDue===0)return t("Not applicable (0 eligible)","Tidak berkenaan (0 layak)");
  return summary.completed+" / "+summary.eligibleDue;
}
export function Adherence({episodeId}:{episodeId:string}) {
  const {t,lang}=useWorkspace();
  const summaries=getAdherence(episodeId), tasks=listTasks(episodeId);
  return <section className="panel pt-section"><div className="pt-section-title"><h3><ClipboardList/>{t("Task adherence","Pematuhan tugasan")}</h3></div>
    <p className="pt-info">{t("Completed / eligible uses the demo schedule. Late completions count as completed. Future and cancelled slots are excluded.","Selesai / layak mengikut jadual demo. Tugasan yang selesai lewat dikira selesai. Slot akan datang dan dibatalkan dikecualikan.")}</p>
    <div className="table-wrap"><table><thead><tr>{[t("Task","Tugasan"),t("Completed / eligible","Selesai / layak"),t("Due","Perlu dibuat"),t("Late","Lewat"),t("Missed","Terlepas"),t("Unknown","Tidak diketahui"),t("Upcoming","Akan datang"),t("Period / definition","Tempoh / takrif")].map(label=><th key={label}>{label}</th>)}</tr></thead><tbody>
      {summaries.map(s=><tr key={s.kind}><th scope="row">{localized(s.kind,t)}</th><td>{fraction(s,t)}</td><td>{s.eligibleDue==null?"—":tasks.filter(task=>task.kind===s.kind&&task.status==="due").length}</td>
        <td>{s.late??"—"}</td><td>{s.missed??"—"}</td><td>{s.unknown??"—"}</td><td>{s.upcoming??"—"}</td><td>{dateText(s.periodStart,lang,true)} – {dateText(s.periodEnd,lang,true)}<small>{s.definitionVersion}</small></td></tr>)}</tbody></table></div>
    {!summaries.length&&<p className="pt-empty">{t("No schedule supplied.","Tiada jadual dibekalkan.")}</p>}
  </section>;
}
function PredictionPanel({episodeId}:{episodeId:string}) {
  const {t,lang}=useWorkspace(); const p=getPrediction(episodeId);
  const measuredAt=p.mode==="active"?listObservations(episodeId).find(o=>o.id===p.observationId)?.measuredAt:null;
  return <section className="panel pt-section"><div className="pt-section-title"><h3>{t("Predictive AI","AI ramalan")}</h3></div>
    {p.mode!=="active"?<p className="pt-info">{p.mode==="silent"?t("Silent mode — predictions not shown.","Mod senyap — ramalan tidak dipaparkan."):t("Model unavailable.","Model tidak tersedia.")}</p>:
    <div className="pt-pad"><div className="pt-prediction"><span>{t("Simulated AI risk","Risiko AI simulasi")} · {p.horizonHours} {t("hours","jam")}</span><strong>{new Intl.NumberFormat(lang==="ms"?"ms-MY":"en-GB",{style:"percent",maximumFractionDigits:1}).format(p.probability)}</strong></div>
      <dl className="pt-definition"><div><dt>{t("Observation","Pemerhatian")}</dt><dd>{dateText(measuredAt??null,lang)}</dd></div><div><dt>{t("Prediction","Ramalan")}</dt><dd>{dateText(p.predictedAt,lang)}</dd></div><div><dt>{t("Model","Model")}</dt><dd>{p.modelVersion}</dd></div></dl>
      <h4>{t("Model contributions","Sumbangan model")} (SHAP)</h4><p className="pt-muted">{t("Positive values raise the model output, negative values lower it. These contributions describe the model and do not establish causation.","Nilai positif meningkatkan output model, nilai negatif menurunkannya. Sumbangan ini menerangkan model dan tidak membuktikan sebab.")}</p>
      <ul className="pt-rows">{p.contributors.slice(0,5).map(c=><li key={c.featureLabel}><span>{fixtureText(c.featureLabel,lang)} <small>{c.inputValue??"—"} {c.inputUnit}</small></span><strong>{c.contribution>0?"+":""}{c.contribution} {fixtureText(p.outputSpace,lang)}</strong></li>)}</ul>
    </div>}</section>;
}
function Latest({episode:e}:{episode:EpisodeSummary}) {
  const {t,lang}=useWorkspace();const o=e.latestObservation;
  const keys:VitalKey[]=["spo2","heartRate","systolicBp","diastolicBp","temperature","painNrs"];
  if(o?.measurements.respiratoryRate)keys.push("respiratoryRate");
  return <section className="panel pt-section"><div className="pt-section-title"><h3><Activity/>{t("Latest observation","Pemerhatian terkini")}</h3>
    <Link href={'/patients/'+e.id+'?tab=observations'}>{t("View trends","Lihat trend")}<ArrowUpRight size={15}/></Link></div>
    {o ? <><div className="pt-info">{dateText(o.measuredAt,lang)} · {t("Received","Diterima")} {dateText(o.receivedAt,lang)}</div>
      <div className="pt-readings">{keys.map(k=>{const m=o.measurements[k];return <div key={k}><span>{t(...vitalLabels[k])}</span><strong>{measurementText(m,t)} {m?.value!=null&&<small>{m.unit}</small>}</strong>
        <small>{localized(m?.source??"unknown",t)}{m && m.quality!=="valid"&&" · "+localized(m.quality,t)}</small>{m?.qualityReason&&<small>{fixtureText(m.qualityReason,lang)}</small>}
        {m?.measuredAt!==o.measuredAt&&<small>{dateText(m?.measuredAt??null,lang)}</small>}</div>})}</div>
      <div className="pt-symptoms"><h4>{t("Reported symptoms","Simptom dilaporkan")}</h4><dl>{symptomKeys.map(k=><div key={k}><dt>{t(...symptomLabels[k])}</dt><dd>{tri(o.symptoms[k],t)}</dd></div>)}</dl></div></>:
      <p className="pt-empty">{t("No observation has been received for this episode.","Belum ada pemerhatian diterima untuk episod ini.")}</p>}</section>;
}
export default function Overview({episode:e}:{episode:EpisodeSummary}) {
  const {t,lang}=useWorkspace();
  const alerts=listAlerts(e.id), active=alerts.filter(a=>a.state!=="resolved");
  const tasks=listTasks(e.id);
  const next=tasks.filter(task=>task.status==="upcoming").sort((a,b)=>a.dueAt.localeCompare(b.dueAt))[0];
  const recent=alerts.flatMap(a=>listAlertHistory(a.id).filter(ev=>ev.action!=="created").map(ev=>({at:ev.at,actor:ev.actor,action:ev.action})));
  const actions:Record<string,string>={acknowledge:t("Acknowledged","Diakui"),record_action:t("Action recorded","Tindakan direkod"),escalate:t("Escalated","Diangkat"),resolve:t("Resolved","Diselesaikan")};
  const latestAction=recent.sort((a,b)=>b.at.localeCompare(a.at))[0];
  return <div className="pt-overview"><div className="pt-stack"><Latest episode={e}/><PredictionPanel episodeId={e.id}/></div><aside className="pt-stack">
    <section className="panel pt-section"><div className="pt-section-title"><h3><Bell/>{t("Unresolved alerts","Amaran belum selesai")}</h3><span className="pt-count">{active.length}</span></div>
      {!active.length?<p className="pt-info">{t("No unresolved alerts recorded.","Tiada amaran belum selesai direkod.")}</p>:<ul className="pt-alerts">{active.map(a=><li key={a.id}><Link href={"/alerts/"+a.id}><span className={"pt-chip pt-"+a.priority}>{a.priority==="red"?t("Urgent · Red","Segera · Merah"):t("Review · Yellow","Semakan · Kuning")}</span><strong>{(lang==="ms"?a.triggerSummaryMs:a.triggerSummary)??t("Trigger unavailable","Pencetus tidak tersedia")}</strong><small>{a.layer==="rule"?t("Rule-based","Berasaskan peraturan"):t("Predictive AI","AI ramalan")} · {dateText(a.createdAt,lang)}</small></Link></li>)}</ul>}</section>
    <section className="panel pt-section"><div className="pt-section-title"><h3><CheckCheck/>{t("Monitoring adherence","Pematuhan pemantauan")}</h3></div><div className="pt-pad">
      <div className="pt-fraction"><strong>{fraction(e.adherence,t)}</strong><span>{t("vital tasks completed / eligible","tugasan tanda vital selesai / layak")}</span></div>
      {e.adherence&&<small>{dateText(e.adherence.periodStart,lang,true)} – {dateText(e.adherence.periodEnd,lang,true)} · {e.adherence.definitionVersion}</small>}
      {next&&<div className="pt-next"><CalendarClock size={16}/><div><span>{t("Next scheduled task","Tugasan berjadual seterusnya")}</span><strong>{localized(next.kind,t)}</strong><small>{dateText(next.dueAt,lang)}</small></div></div>}</div></section>
    <UpcomingConsultation episodeId={e.id}/>
    <section className="panel pt-section"><div className="pt-section-title"><h3>{t("Last clinical action","Tindakan klinikal terakhir")}</h3></div>
      <p className="pt-info">{latestAction?<>{actions[latestAction.action]??t("Activity recorded","Aktiviti direkod")} · {fixtureText(latestAction.actor,lang)}<br/>{dateText(latestAction.at,lang)}</>:t("No recorded alert action.","Tiada tindakan amaran direkod.")}</p></section>
  </aside></div>;
}

