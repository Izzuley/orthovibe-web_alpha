"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { ResponsiveContainer, LineChart, CartesianGrid, XAxis, YAxis, Tooltip, Line, ReferenceLine, ReferenceArea } from "recharts";
import { fixtureText, getBaselineRanges, listObservations } from "@/features/clinical";
import type { BaselineOrRange, Observation, SymptomKey, VitalKey } from "@/features/clinical";
import { now } from "@/lib/runtime";
import { useWorkspace } from "@/lib/workspace";
import { chartData, chartGroups, observationsInWindow, symptomKeys, symptomLabels, symptomValue, vitalLabels } from "./observation-data";
import type { WindowKey } from "./observation-data";
import { dateText, localized, measurementText, tri } from "./display";

const colors = ["var(--pt-line)", "var(--pt-secondary-line)"];
const windowChoices = ["24h", "3d", "7d", "all"] as const;
const coreVitals: VitalKey[] = ["spo2", "systolicBp", "diastolicBp", "heartRate", "temperature", "painNrs"];

function Pager({ current, total, change }: {current: number; total: number; change: (page: number) => void}) {
  const {t} = useWorkspace();
  if (total <= 1) return null;
  return <div className="pt-pager"><span>{t("Page", "Halaman")} {current + 1} / {total}</span>
    <button type="button" className="btn" disabled={current === 0} onClick={() => change(current - 1)} aria-label={t("Previous page", "Halaman sebelumnya")}><ChevronLeft size={16}/></button>
    <button type="button" className="btn" disabled={current + 1 >= total} onClick={() => change(current + 1)} aria-label={t("Next page", "Halaman seterusnya")}><ChevronRight size={16}/></button></div>;
}
export function Trend({group, observations, ranges, domain}: { group: typeof chartGroups[number]; observations: Observation[]; ranges: BaselineOrRange[]; domain: [number, number] }) {
  const {t,lang} = useWorkspace();
  const points = chartData(observations, group.keys);
  const keys: readonly VitalKey[] = group.keys;
  const timeLabel = new Intl.DateTimeFormat(lang === "ms" ? "ms-MY" : "en-GB", {
    timeZone: "Asia/Kuala_Lumpur", ...(domain[1] - domain[0] <= 86_400_000 ? {hour:"2-digit",minute:"2-digit",hourCycle:"h23"} : {day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}),
  });
  const references = ranges.filter(r => keys.includes(r.key));
  const hasValues = points.some(p => keys.some(k => typeof p[k] === "number"));
  return <article className="pt-plot">
    <div className="pt-plot-title"><h4>{t(group.label[0],group.label[1])}</h4><span>{group.unit}</span></div>
    {keys.length > 1 && <div className="pt-legend">{keys.map((k,i) => <span key={k}><i style={{background:colors[i]}}/>{t(...vitalLabels[k])}</span>)}</div>}
    {hasValues ? <div className="pt-chart" role="img" aria-label={t("Measurement trend. Exact values are in the observation log.", "Trend bacaan. Nilai tepat terdapat dalam log pemerhatian.")}>
      <ResponsiveContainer width="100%" height={135} minWidth={0}><LineChart data={points} margin={{left:2,right:17,top:9,bottom:2}} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke="var(--pt-border)" strokeDasharray="3 4"/>
        <XAxis dataKey="time" type="number" scale="time" domain={domain} allowDataOverflow tickFormatter={n=>timeLabel.format(n)} minTickGap={19} tickCount={4} tickLine={false} axisLine={false} fontSize={12} tick={{fill:"var(--pt-muted)"}}/>
        <YAxis domain={group.id === "pain" ? [0,10] : ["auto","auto"]} allowDecimals={group.id === "temperature"} width={57} tickCount={4} tickLine={false} axisLine={false} fontSize={12} tick={{fill:"var(--pt-muted)"}}/>
        {references.map(r=> r.lower != null && r.upper != null && <ReferenceArea key={r.key+"band"} y1={r.lower} y2={r.upper} fill="var(--pt-line)" fillOpacity={0.08} ifOverflow="extendDomain"/>)}
        {references.map(r=> r.baseline != null && <ReferenceLine key={r.key+"base"} y={r.baseline} stroke="var(--pt-muted)" strokeDasharray="4 3" ifOverflow="extendDomain"/>)}
        <Tooltip isAnimationActive={false} labelFormatter={n=>dateText(new Date(Number(n)).toISOString(),lang)} />
        {keys.map((k,i)=><Line key={k} name={t(...vitalLabels[k])+" ("+group.unit+")"} dataKey={k} type="linear" stroke={colors[i]} strokeWidth={1.8} dot={{r:3,fill:colors[i],strokeWidth:0}} connectNulls={false} isAnimationActive={false}/>)}
      </LineChart></ResponsiveContainer>
    </div> : <p className="pt-chart-blank">{t("No plottable readings in this period.", "Tiada bacaan untuk diplot dalam tempoh ini.")}</p>}
    {references.map(r=><small key={r.key} className="pt-reference">{t(...vitalLabels[r.key])} · {r.baseline != null && <>{t("Baseline", "Garis dasar")} {r.baseline} {r.unit} ({dateText(r.baselineAt,lang,true)}) · </>}{r.lower != null && r.upper != null && <>{t("Reference interval","Julat rujukan")} {r.lower}–{r.upper} {r.unit} · </>}{fixtureText(r.source,lang)} · {r.policyVersion}</small>)}
  </article>;
}

function ObservationLog({rows}:{rows:Observation[]}) {
  const {t,lang}=useWorkspace();
  const [page,setPage]=useState(0);
  const vitals=rows.some(r=>r.measurements.respiratoryRate) ? [...coreVitals,"respiratoryRate" as const] : coreVitals;
  return <section className="panel pt-section">
    <div className="pt-section-title"><h3>{t("Observation log","Log pemerhatian")}</h3><span>{rows.length} {t("records","rekod")}</span></div>
    {rows.length ? <><div className="table-wrap"><table><thead><tr><th>{t("Measured / received","Diukur / diterima")}</th>{vitals.map(k=><th key={k}>{t(...vitalLabels[k])}</th>)}<th>{t("Provenance","Asal data")}</th></tr></thead>
    <tbody>{rows.slice(page*5,page*5+5).map(o=><tr key={o.id}><td><div>{dateText(o.measuredAt,lang)}</div><small>{dateText(o.receivedAt,lang)}</small></td>
      {vitals.map(k=>{const m=o.measurements[k]; return <td key={k}>{measurementText(m,t)} {m?.value != null && m.unit}
        {m && m.quality!=="valid" && <small className="pt-quality">{localized(m.quality,t)}{m.qualityReason && " · "+fixtureText(m.qualityReason,lang)}</small>}
        {m?.measuredAt && m.measuredAt!==o.measuredAt && <small>{dateText(m.measuredAt,lang)}</small>}</td>})}
      <td><details><summary>{t("Sources","Sumber")}</summary><dl className="pt-sources">{vitals.map(k=><div key={k}><dt>{t(...vitalLabels[k])}</dt><dd>{localized(o.measurements[k]?.source ?? "unknown",t)}</dd></div>)}</dl></details></td></tr>)}</tbody></table></div>
      <Pager current={page} total={Math.ceil(rows.length/5)} change={setPage}/></> : <p className="pt-empty">{t("No observations in this period.","Tiada pemerhatian dalam tempoh ini.")}</p>}
  </section>;
}
function SymptomLog({rows}:{rows:Observation[]}) {
  const {t,lang}=useWorkspace();
  const [symptom,setSymptom]=useState<SymptomKey|"all">("all"), [day,setDay]=useState(""), [page,setPage]=useState(0);
  const filtered=rows.filter(o=>!day || new Date(Date.parse(o.measuredAt)+8*3600000).toISOString().slice(0,10)===day);
  const keys=symptom==="all"?symptomKeys:[symptom];
  return <section className="panel pt-section"><div className="pt-section-title"><h3>{t("Symptom log","Log simptom")}</h3></div>
    <div className="pt-tools"><label>{t("Symptom","Simptom")}<select value={symptom} onChange={e=>{setSymptom(e.target.value as typeof symptom);setPage(0)}}><option value="all">{t("All symptoms","Semua simptom")}</option>{symptomKeys.map(k=><option key={k} value={k}>{t(...symptomLabels[k])}</option>)}</select></label>
      <label>{t("Recorded date (MYT)","Tarikh direkod (MYT)")}<input type="date" value={day} onChange={e=>{setDay(e.target.value);setPage(0)}}/></label>{day && <button className="btn" onClick={()=>{setDay("");setPage(0)}}>{t("Clear date","Kosongkan tarikh")}</button>}</div>
    {filtered.length ? <><div className="table-wrap"><table><thead><tr><th>{t("Recorded","Direkod")}</th>{keys.map(k=><th key={k}>{t(...symptomLabels[k])}</th>)}</tr></thead><tbody>
      {filtered.slice(page*5,page*5+5).map(o=><tr key={o.id}><td>{dateText(o.measuredAt,lang)}</td>{keys.map(k=><td key={k}>{tri(symptomValue(o,k),t)}</td>)}</tr>)}</tbody></table></div><Pager current={page} total={Math.ceil(filtered.length/5)} change={setPage}/></> :
      <p className="pt-empty">{t("No symptom records for this selection.","Tiada rekod simptom untuk pilihan ini.")}</p>}
  </section>;
}

export default function Observations({episodeId}:{episodeId:string}) {
  const {t}=useWorkspace();
  const [period,setPeriod]=useState<WindowKey>("7d"),[metric,setMetric]=useState("all");
  const readings=listObservations(episodeId);
  const ranges=getBaselineRanges(episodeId);
  const clock=now();
  const rows=observationsInWindow(readings,period,clock).slice().sort((a,b)=>b.measuredAt.localeCompare(a.measuredAt));
  const times=rows.flatMap(o=>[Date.parse(o.measuredAt), ...Object.values(o.measurements).flatMap(m=>m?.measuredAt?[Date.parse(m.measuredAt)]:[])]);
  const end=Date.parse(clock), periodMs=period==="all"?0:{"24h":1,"3d":3,"7d":7}[period]*86_400_000;
  const bounds:[number,number]=period==="all"&&times.length?[Math.min(...times)-60000,Math.max(...times)+60000]:[end-(periodMs||86400000),end];
  const groups=chartGroups.filter(g=>g.id!=="breathing" || readings.some(o=>o.measurements.respiratoryRate));
  return <div className="pt-stack"><section className="panel pt-section"><div className="pt-section-title"><h3>{t("Measurement trends","Trend pengukuran")}</h3>
    <div className="pt-segment" role="group" aria-label={t("Time range","Julat masa")}>{windowChoices.map(w=><button key={w} aria-pressed={w===period} onClick={()=>setPeriod(w)}>{w==="all"?t("All","Semua"):t(w,{"24h":"24j","3d":"3h","7d":"7h"}[w])}</button>)}</div></div>
    <div className="pt-tools"><label className="pt-inline"><SlidersHorizontal size={15}/>{t("Measurement","Pengukuran")}<select value={metric} onChange={e=>setMetric(e.target.value)}><option value="all">{t("All measurements","Semua pengukuran")}</option>{groups.map(g=><option key={g.id} value={g.id}>{t(g.label[0],g.label[1])}</option>)}</select></label><span>{t("Measurement times in MYT","Masa pengukuran dalam MYT")}</span></div>
    <div className="pt-plot-grid">{groups.filter(g=>metric==="all"||g.id===metric).map(g=><Trend key={g.id} group={g} observations={rows} ranges={ranges} domain={bounds}/>)}</div>
    {!ranges.length && <p className="pt-footnote">{t("No baseline or reference interval supplied.", "Garis dasar dan julat rujukan tidak dibekalkan.")}</p>}
    </section><ObservationLog key={period} rows={rows}/><SymptomLog key={"sym"+period} rows={rows}/></div>;
}


