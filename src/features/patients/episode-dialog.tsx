"use client";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { completeEpisode, enrollEpisode, fixtureText, updateEpisode } from "@/features/clinical";
import type { EpisodeSummary } from "@/features/clinical";
import { useWorkspace } from "@/lib/workspace";
import type { Translate } from "./display";

type Intent = "enroll" | "edit" | "completed" | "archived";
type Fields = {studyId:string; displayLabel:string; surgeryDate:string; start:string; end:string; team:string; consent:boolean; reason:string};
type Problems = Partial<Record<keyof Fields|"form",string>>;
function localTime(iso: string|null|undefined) {
  return iso ? new Date(Date.parse(iso)+8*3600000).toISOString().slice(0,16) : "";
}
function validate(fields: Fields, intent: Intent, t:Translate):Problems {
  const issues:Problems={};
  if (intent==="completed" || intent==="archived") {
    if (!fields.reason.trim()) issues.reason=t("Enter a reason.","Masukkan sebab.");
    return issues;
  }
  if (!/^DEMO-[A-Z0-9-]{1,20}$/i.test(fields.studyId.trim())) issues.studyId=t("Enter a synthetic study ID beginning with DEMO-.","Masukkan ID kajian sintetik bermula dengan DEMO-.");
  if (!fields.displayLabel.trim()) issues.displayLabel=t("Enter a synthetic display alias.","Masukkan nama samaran sintetik.");
  if (!fields.surgeryDate) issues.surgeryDate=t("Enter the surgery date.","Masukkan tarikh pembedahan.");
  if (!fields.start) issues.start=t("Enter the monitoring start.","Masukkan masa mula pemantauan.");
  if (!fields.end) issues.end=t("Enter the monitoring end.","Masukkan masa tamat pemantauan.");
  if (fields.start && fields.surgeryDate && fields.start.slice(0,10)<fields.surgeryDate) issues.start=t("Monitoring must start on or after the surgery date.", "Pemantauan mesti bermula pada atau selepas tarikh pembedahan.");
  if (fields.start && fields.end && fields.end<=fields.start) issues.end=t("Monitoring must end after it starts.", "Pemantauan mesti tamat selepas masa mula.");
  if (!fields.consent) issues.consent=t("Confirm that consent and eligibility have been recorded.", "Sahkan bahawa persetujuan dan kelayakan telah direkod.");
  return issues;
}

export default function EpisodeDialog({intent,episode,children,primary=false,onCommitted}:{
  intent:Intent;episode?:EpisodeSummary;children:ReactNode;primary?:boolean;onCommitted:(message:string)=>void;
}) {
  const {t,lang,session,degraded,refresh} = useWorkspace();
  const [open,setOpen]=useState(false), [busy,setBusy]=useState(false), [issues,setIssues]=useState<Problems>({});
  const [version,setVersion]=useState("");
  const initial=():Fields=>({studyId:episode?.studyId??"",displayLabel:episode?.displayLabel??"",surgeryDate:episode?.surgeryDate??"",
    start:localTime(episode?.monitoringStartAt),end:localTime(episode?.monitoringEndAt),team:episode?.assignedTeamLabel??session?.team??"",consent:episode?.consentStatus==="recorded",reason:""});
  const [fields,setFields]=useState<Fields>(initial);
  const changesState=intent==="completed"||intent==="archived";
  const label={enroll:t("Enroll patient","Daftar pesakit"),edit:t("Edit episode","Sunting episod"),completed:t("Complete monitoring","Tamatkan pemantauan"),archived:t("Archive episode","Arkibkan episod")}[intent];
  const update=(key:keyof Fields,value:string|boolean)=>{setFields(f=>({...f,[key]:value}));setIssues(i=>({...i,[key]:undefined,form:undefined}))};
  async function submit(event:FormEvent) {
    event.preventDefault();
    if (busy || degraded) return;
    const problems=validate(fields,intent,t);
    if (Object.keys(problems).length) {setIssues(problems); return}
    setBusy(true);
    try {
      if (changesState && episode) completeEpisode(episode.id,version,intent,fields.reason.trim());
      else {
        const input={studyId:fields.studyId.trim(),displayLabel:fields.displayLabel.trim(),surgeryDate:fields.surgeryDate,
          monitoringStartAt:new Date(fields.start+":00+08:00").toISOString(), monitoringEndAt:new Date(fields.end+":00+08:00").toISOString(),
          assignedTeamLabel:fields.team,consentStatus:"recorded" as const};
        if (intent==="edit" && episode) updateEpisode(episode.id,version,input);
        else if (intent==="enroll") enrollEpisode(input);
      }
      await refresh(); setOpen(false);
      onCommitted(fields.studyId+" · "+({enroll:t("Patient enrolled.","Pesakit didaftarkan."),edit:t("Episode updated.","Episod dikemas kini."),completed:t("Monitoring marked completed.","Pemantauan ditandai selesai."),archived:t("Episode archived.","Episod diarkibkan.")}[intent]));
    } catch(error) {
      const code=error instanceof Error?error.message.toLowerCase():"";
      if(code==="duplicate")setIssues({studyId:t("This study ID is already in use.","ID kajian ini telah digunakan.")});
      else setIssues({form:code==="active_alerts"?t("Resolve the outstanding alerts before changing the episode state.","Selesaikan amaran yang masih aktif sebelum menukar status episod."):
        code==="conflict"?t("The episode changed. Close this dialog, refresh and review before retrying.","Episod telah berubah. Tutup dialog ini, muat semula dan semak sebelum mencuba lagi."):
        code==="invalid"?t("Check the study ID, dates, alias and recorded consent.","Semak ID kajian, tarikh, nama samaran dan rekod persetujuan."):
        t("Unable to save. Check service status and try again.","Tidak dapat menyimpan. Semak status perkhidmatan dan cuba lagi.")});
    } finally {setBusy(false)}
  }
  function field(key:Exclude<keyof Fields,"consent"|"reason">,name:string,type="text",locked=false) {
    const eid="patient-"+intent+"-"+key;
    return <label className="pt-form-field">{name}<input type={type} id={eid} value={fields[key]} readOnly={locked} aria-invalid={!!issues[key]} aria-describedby={issues[key]?eid+"-error":undefined}
      onChange={e=>update(key,e.target.value)} maxLength={key==="studyId"?25:key==="displayLabel"?64:undefined}/>{issues[key]&&<small id={eid+"-error"}>{issues[key]}</small>}</label>;
  }
  return <Dialog.Root open={open} onOpenChange={next=>{if(busy)return;if(next){setFields(initial());setVersion(episode?.version??"");setIssues({})}setOpen(next)}}>
    <Dialog.Trigger asChild><button className={"btn "+(primary?"primary":"")} disabled={degraded}>{children}</button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="pt-backdrop"/><Dialog.Content className="pt-dialog">
      <div className="pt-modal-head"><Dialog.Title>{label}</Dialog.Title><Dialog.Close asChild><button className="pt-icon-button" aria-label={t("Close","Tutup")} disabled={busy}><X size={18}/></button></Dialog.Close></div>
      <Dialog.Description>{episode ? fixtureText(episode.displayLabel,lang)+" · "+episode.studyId : t("Use a synthetic study ID and alias. Enter the recorded episode details.","Gunakan ID kajian dan nama samaran sintetik. Masukkan butiran episod yang direkod.")}</Dialog.Description>
      <form onSubmit={submit} noValidate>
        {changesState?<><p>{t("The episode and its observation history will remain available in the registry.","Episod dan sejarah pemerhatiannya akan kekal dalam daftar.")}</p>
          <label className="pt-form-field">{t("Reason","Sebab")}<textarea value={fields.reason} onChange={e=>update("reason",e.target.value)} maxLength={500} aria-invalid={!!issues.reason} aria-describedby={issues.reason?"reason-error":undefined}/>{issues.reason&&<small id="reason-error">{issues.reason}</small>}</label></>:
          <div className="pt-form-grid">{field("studyId",t("Synthetic study ID","ID kajian sintetik"),"text",intent==="edit")}{field("displayLabel",t("Display alias","Nama samaran"))}
            {field("surgeryDate",t("Surgery date","Tarikh pembedahan"),"date")}
            <label className="pt-form-field">{t("Assigned team","Pasukan ditugaskan")}<select value={fields.team} onChange={e=>update("team",e.target.value)}><option value={fields.team}>{fixtureText(fields.team,lang)}</option></select></label>
            {field("start",t("Monitoring start (MYT)","Mula pemantauan (MYT)"),"datetime-local")}{field("end",t("Monitoring end (MYT)","Tamat pemantauan (MYT)"),"datetime-local")}
            <label className="pt-checkbox"><input type="checkbox" checked={fields.consent} onChange={e=>update("consent",e.target.checked)} aria-invalid={!!issues.consent} aria-describedby={issues.consent?"consent-error":undefined}/>{t("Consent and eligibility recorded","Persetujuan dan kelayakan direkod")}</label>
            {issues.consent&&<small id="consent-error" className="pt-error">{issues.consent}</small>}</div>}
        {issues.form && <p className="pt-error" role="alert">{issues.form}</p>}
        <div className="pt-modal-actions"><Dialog.Close asChild><button type="button" className="btn" disabled={busy}>{t("Cancel","Batal")}</button></Dialog.Close>
          <button className="btn primary" disabled={busy||degraded} type="submit">{busy?t("Saving…","Menyimpan…"):changesState?t("Confirm","Sahkan")+" · "+label:intent==="edit"?t("Save changes","Simpan perubahan"):label}</button></div>
      </form></Dialog.Content></Dialog.Portal></Dialog.Root>;
}

