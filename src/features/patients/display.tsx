import { Activity, Check, CircleHelp, Clock3, TriangleAlert } from "lucide-react";
import type { EpisodeSummary, Measurement } from "@/features/clinical";
import { useWorkspace } from "@/lib/workspace";

export type Translate = (en: string, ms: string) => string;
export function dateText(iso: string | null, lang: string, dateOnly = false) {
  if (!iso) return lang === "ms" ? "Tiada maklumat" : "Unavailable";
  return new Intl.DateTimeFormat(lang === "ms" ? "ms-MY" : "en-GB", {
    timeZone: "Asia/Kuala_Lumpur", day: "2-digit", month: "short", year: "numeric",
    ...(dateOnly ? {} : { hour: "2-digit", minute: "2-digit", hourCycle: "h23" as const }),
  }).format(new Date(iso)) + (dateOnly ? "" : " MYT");
}
export function localized(value: string | null, t: Translate) {
  if (!value) return t("Unavailable", "Tiada maklumat");
  const known: Record<string, string> = {
    "manual": "Manual", "device": "Peranti", "caregiver": "Penjaga", "unknown": "Tidak diketahui",
    valid: "Sah", flagged: "Ditandai", invalid: "Tidak sah", missing: "Tiada bacaan",
    completed: "Selesai", archived: "Diarkibkan", active: "Aktif", upcoming: "Akan datang", due: "Perlu dibuat",
    missed: "Terlepas", late: "Lewat", cancelled: "Dibatalkan", vitals: "Tanda vital", pain: "Kesakitan",
    rehab: "Rehabilitasi", consultation: "Konsultasi", "ACL reconstruction": "Rekonstruksi ACL",
    "Alpha team": "Pasukan Alfa", "Beta team": "Pasukan Beta", "log-odds": "log odds",
  };
  if (/^Patient A\d+$/i.test(value)) return t(value, value.replace(/patient/i, "Pesakit"));
  if (/^Team /i.test(value)) return t(value, value.replace(/^Team /i, "Pasukan "));
  return t(value.charAt(0).toUpperCase() + value.slice(1), known[value] ?? value);
}
export function StateBadge({ state }: { state: EpisodeSummary["state"] }) {
  const {t} = useWorkspace();
  return <span className={'pt-state pt-state-' + state}><span aria-hidden="true" />{localized(state,t)}</span>;
}
export function StatusBadges({ episode: e }: { episode: EpisodeSummary }) {
  const {t} = useWorkspace();
  const labels = {red:t("Urgent · Red","Segera · Merah"),yellow:t("Review · Yellow","Semakan · Kuning"),green:t("Routine · Green","Rutin · Hijau"),unknown:t("Unknown","Tidak diketahui")};
  const fresh = {current:t("Current","Terkini"),stale:t("Stale","Data lama"),missing:t("Missing readings","Bacaan tiada"),unknown:t("Freshness unknown","Kesegaran tidak diketahui")};
  const Icon = {red:TriangleAlert,yellow:Activity,green:Check,unknown:CircleHelp}[e.priority];
  return <><span className={'pt-chip pt-' + e.priority}><Icon size={13}/>{labels[e.priority]}</span><span className="pt-chip pt-neutral"><Clock3 size={13}/>{fresh[e.freshness]}</span></>;
}
export function measurementText(m: Measurement | undefined, t: Translate) {
  if (!m || m.value === null) return t("Not recorded", "Tidak direkod");
  return String(m.value);
}
export function tri(value: boolean | null | undefined, t: Translate) {
  return value == null ? t("Not recorded","Tidak direkod") : value ? t("Yes","Ya") : t("No","Tidak");
}
