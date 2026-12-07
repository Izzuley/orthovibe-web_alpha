import type {AlertAction, AlertState, Freshness, Priority} from '@/features/clinical'
type Pair=[string,string]
export const stateLabels:Record<AlertState,Pair>={open:['Open','Terbuka'],acknowledged:['Acknowledged','Diakui'],in_review:['In review','Dalam semakan'],escalated:['Escalated','Dirujuk'],resolved:['Resolved','Diselesaikan']}
export const actionLabels:Record<AlertAction,Pair>={acknowledge:['Acknowledge','Akui'],record_action:['Record action','Rekod tindakan'],escalate:['Escalate','Rujuk'],resolve:['Resolve','Selesaikan']}
export const priorities:Record<Priority,Pair>={red:['Urgent · Red','Segera · Merah'],yellow:['Review · Yellow','Semakan · Kuning'],green:['Routine · Green','Rutin · Hijau'],unknown:['Unknown','Tidak diketahui']}
export const freshness:Record<Freshness,Pair>={current:['Current','Terkini'],missing:['No reading','Tiada bacaan'],stale:['Stale','Data lama'],unknown:['Freshness unknown','Kesegaran tidak diketahui']}
export const sources={rule:['Rule-based','Berasaskan peraturan'] as Pair,ai:['Predictive AI','AI ramalan'] as Pair}
export const timelineLabels:Record<string,Pair>={created:['Alert opened','Amaran dibuka'],acknowledge:stateLabels.acknowledged,record_action:['Action recorded','Tindakan direkod'],escalate:stateLabels.escalated,resolve:stateLabels.resolved}
export const codes:Record<string,Pair>={surgeon:['Assigned surgeon','Pakar bedah bertugas'],ward_lead:['Ward lead','Ketua wad'],review_documented:['Review documented','Semakan direkod'],followup_arranged:['Follow-up arranged','Susulan diatur'],handed_over:['Handed over','Diserah tugas']}
export function formatWhen(iso:string|null,lang:'en'|'ms'){
  if(!iso)return lang==='en'?'Unavailable':'Tidak tersedia'
  return new Intl.DateTimeFormat(lang==='ms'?'ms-MY':'en-GB',{timeZone:'Asia/Kuala_Lumpur',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(iso))+' MYT'
}
