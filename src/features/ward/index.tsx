"use client";
import { useState } from "react";
import Link from "next/link";
import { PatientPreview } from "./patient-preview";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  Clock3,
  Filter,
  Search,
  Users,
  TriangleAlert,
  ClipboardList,
  Activity,
} from "lucide-react";
import {
  listAlerts,
  listEpisodes,
  fixtureText,
  type Priority,
} from "@/features/clinical";
import { myTime } from "@/lib/runtime";
import { useWorkspace } from "@/lib/workspace";
export default function Ward() {
  const { t, lang } = useWorkspace(),
    [query, search] = useState(""),
    [scope, setScope] = useState("all"),
    [advanced, expand] = useState(false),
    [fresh, setFresh] = useState(""),
    [day, setDay] = useState(""),
    [team, setTeam] = useState(""),
    [sort, setSort] = useState("priority");
  const eps = listEpisodes().filter((e) => e.state === "active"),
    rank: Record<Priority, number> = {
      red: 0,
      yellow: 1,
      unknown: 2,
      green: 3,
    };
  const names = {
    red: t("Urgent · Red", "Segera · Merah"),
    yellow: t("Review · Yellow", "Semak · Kuning"),
    green: t("Routine · Green", "Rutin · Hijau"),
    unknown: t("Unknown", "Tidak diketahui"),
  };
  const counts = [
    ["all", t("Active episodes", "Episod aktif"), eps.length, Users],
    [
      "red",
      t("Urgent review", "Semakan segera"),
      eps.filter((e) => e.priority === "red").length,
      TriangleAlert,
    ],
    [
      "yellow",
      t("Awaiting review", "Menunggu semakan"),
      eps.filter((e) => e.priority === "yellow").length,
      ClipboardList,
    ],
    [
      "overdue",
      t("Overdue observations", "Pemerhatian tertunggak"),
      eps.reduce((a, e) => a + e.overdueObservationCount, 0),
      Clock3,
    ],
  ] as const;
  const rows = eps
    .filter(
      (e) =>
        (scope === "all" ||
          scope === e.priority ||
          (scope === "overdue" && e.overdueObservationCount > 0)) &&
        (!fresh || fresh === e.freshness) &&
        (!day || day === String(e.postOpDay)) &&
        (!team || team === e.assignedTeamLabel) &&
        (fixtureText(e.displayLabel, lang) + " " + e.studyId)
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "id"
        ? a.studyId.localeCompare(b.studyId)
        : sort === "recent"
          ? (b.lastObservationAt ?? "").localeCompare(a.lastObservationAt ?? "")
          : rank[a.priority] - rank[b.priority] ||
            (a.oldestPendingAt ?? "z").localeCompare(
              b.oldestPendingAt ?? "z",
            ) ||
            a.id.localeCompare(b.id),
    );
  const freshness = (v: string) =>
    ({
      current: t("Current", "Semasa"),
      stale: t("Stale", "Lapuk"),
      missing: t("Missing", "Tiada"),
      unknown: t("Unknown", "Tidak diketahui"),
    })[v] ?? v;
  const clear = () => {
    search("");
    setScope("all");
    setDay("");
    setTeam("");
    setFresh("");
  };
  return (
    <>
      <div className="page-head">
        <div>
          <div className="date">
            <CalendarDays size={14} />
            {t("Sunday, 6 December 2026", "Ahad, 6 Disember 2026")}
          </div>
          <h1>{t("Ward overview", "Gambaran wad")}</h1>
          <p>
            {t("Postoperative ACL monitoring", "Pemantauan ACL pascaoperasi")}{" "}
            <span> / </span> {t("Assigned ward", "Wad ditugaskan")}
          </p>
        </div>
        <Link className="btn primary" href="/alerts">
          <Bell size={16} />
          {t("View alerts", "Lihat amaran")}
          <ArrowUpRight size={16} />
        </Link>
      </div>
      <div className="metrics">
        {counts.map(([v, label, n, Icon]) => (
          <button
            key={v}
            className={scope === v ? "chosen" : ""}
            onClick={() => setScope(v)}
            aria-pressed={scope === v}
          >
            <div>
              <span className={"metric-icon " + v}>
                <Icon size={17} />
              </span>
              <span className="metric-label">{label}</span>
            </div>
            <strong>{n}</strong>
          </button>
        ))}
      </div>
      <div className="ward-worklist">
        <section className="panel wardlist">
          <div className="section-head">
            <div>
              <Activity size={18} />
              <h2>{t("Patient monitoring", "Pemantauan pesakit")}</h2>
              <span className="counter">{rows.length}</span>
            </div>
            <button
              className="btn"
              aria-expanded={advanced}
              onClick={() => expand(!advanced)}
            >
              <Filter size={14} />
              {t("Filters", "Penapis")}
              {[fresh, day, team].filter(Boolean).length || ""}
            </button>
          </div>
          <div className="toolbar">
            <label className="search">
              <Search size={16} />
              <input
                aria-label={t("Search patients", "Cari pesakit")}
                placeholder={t(
                  "Search patient or study ID",
                  "Cari pesakit atau ID kajian",
                )}
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <select
              aria-label={t("Priority", "Keutamaan")}
              value={scope}
              onChange={(e) => setScope(e.target.value)}
            >
              <option value="all">
                {t("All priorities", "Semua keutamaan")}
              </option>
              {Object.entries(names).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
              <option value="overdue">{t("Overdue", "Tertunggak")}</option>
            </select>
            <select
              aria-label={t("Sort", "Isih")}
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="priority">
                {t("Priority first", "Keutamaan dahulu")}
              </option>
              <option value="recent">
                {t("Latest reading", "Bacaan terkini")}
              </option>
              <option value="id">{t("Study ID", "ID kajian")}</option>
            </select>
            {(scope !== "all" || query || fresh || day || team) && (
              <button className="btn ghost" onClick={clear}>
                {t("Clear all", "Kosongkan")}
              </button>
            )}
          </div>
          {advanced && (
            <div className="toolbar">
              {[
                [
                  fresh,
                  setFresh,
                  t("All freshness states", "Semua status data"),
                  ["current", "stale", "missing", "unknown"],
                ],
                [
                  day,
                  setDay,
                  t("All postoperative days", "Semua hari pascaoperasi"),
                  Array.from(new Set(eps.map((e) => String(e.postOpDay)))),
                ],
                [
                  team,
                  setTeam,
                  t("All teams", "Semua pasukan"),
                  Array.from(
                    new Set(eps.map((e) => e.assignedTeamLabel ?? "")),
                  ),
                ],
              ].map(([val, fn, label, opts]) => (
                <select
                  key={String(label)}
                  aria-label={String(label)}
                  value={String(val)}
                  onChange={(e) => (fn as (s: string) => void)(e.target.value)}
                >
                  <option value="">{String(label)}</option>
                  {(opts as string[]).map((o) => (
                    <option key={o} value={o}>
                      {freshness(fixtureText(o, lang))}
                    </option>
                  ))}
                </select>
              ))}
            </div>
          )}
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {[
                    t("Patient / episode", "Pesakit / episod"),
                    t("Priority", "Keutamaan"),
                    t("Last reading", "Bacaan terakhir"),
                    t("Measurements", "Ukuran"),
                    t("Adherence", "Pematuhan"),
                    t("Alerts", "Amaran"),
                    "",
                  ].map((v, i) => (
                    <th key={i}>{v}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => {
                  const m = e.latestObservation?.measurements,
                    a = e.adherence;
                  return (
                    <tr key={e.id}>
                      <td>
                        <div className="peek-name">
                          <Link
                            className="patient-link"
                            href={"/patients/" + e.id}
                          >
                            {fixtureText(e.displayLabel, lang)}
                          </Link>
                          <PatientPreview episode={e} />
                        </div>
                        <small>
                          {e.studyId} · POD {e.postOpDay ?? "—"}
                        </small>
                      </td>
                      <td>
                        <span className={"priority " + e.priority}>
                          <i />
                          {names[e.priority]}
                        </span>
                      </td>
                      <td>
                        {myTime(e.lastObservationAt, lang, true)}
                        <small
                          className={e.freshness === "stale" ? "stale" : ""}
                        >
                          {freshness(e.freshness)}
                        </small>
                      </td>
                      <td>
                        {m?.spo2?.value ?? "—"}% SpO₂ ·{" "}
                        {m?.heartRate?.value ?? "—"} bpm
                        <small>
                          {m?.systolicBp?.value ?? "—"}/
                          {m?.diastolicBp?.value ?? "—"} mmHg ·{" "}
                          {t("Pain", "Sakit")} {m?.painNrs?.value ?? "—"}/10
                        </small>
                      </td>
                      <td>
                        {a?.eligibleDue == null ? (
                          t("Unavailable", "Tiada data")
                        ) : a.eligibleDue === 0 ? (
                          t("Not applicable", "Tidak berkenaan")
                        ) : (
                          <>
                            {a.completed} / {a.eligibleDue}
                            <progress
                              value={a.completed ?? 0}
                              max={a.eligibleDue}
                            />
                          </>
                        )}
                      </td>
                      <td>{e.openAlertCount}</td>
                      <td>
                        <Link
                          aria-label={
                            t("Open patient", "Buka pesakit") + " " + e.studyId
                          }
                          href={"/patients/" + e.id}
                        >
                          <ArrowRight size={17} />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!rows.length && (
            <p className="empty">
              {eps.length
                ? t("No matching patients", "Tiada pesakit sepadan")
                : t("No active episodes", "Tiada episod aktif")}
            </p>
          )}
        </section>
        <aside
          className="ward-attention panel"
          aria-label={t("Ward attention", "Perhatian wad")}
        >
          <h2>
            <Bell size={17} />
            {t("Needs review", "Perlu disemak")}
          </h2>
          {listAlerts()
            .filter((alert) => alert.state === "open")
            .sort(
              (a, b) =>
                rank[a.priority] - rank[b.priority] ||
                a.createdAt.localeCompare(b.createdAt),
            )
            .slice(0, 3)
            .map((alert) => {
              const episode = eps.find((e) => e.id === alert.episodeId);
              return (
                episode && (
                  <Link
                    className="attention-item"
                    key={alert.id}
                    href={"/alerts/" + alert.id}
                  >
                    <span className={"priority " + alert.priority}>
                      <i />
                      {names[alert.priority]}
                    </span>
                    <strong>
                      {t(
                        alert.triggerSummary ?? "Trigger unavailable",
                        alert.triggerSummaryMs ?? "Pencetus tidak tersedia",
                      )}
                    </strong>
                    <small>
                      {episode.studyId} · {t("Opened", "Dibuka")}{" "}
                      {myTime(alert.createdAt, lang, true)} MYT
                    </small>
                  </Link>
                )
              );
            })}
          {!listAlerts().some((alert) => alert.state === "open") && (
            <p className="empty">
              {t("No open alerts", "Tiada amaran terbuka")}
            </p>
          )}
          <Link className="attention-all" href="/alerts">
            {t("Open alert queue", "Buka senarai amaran")}
            <ArrowRight size={15} />
          </Link>
        </aside>
      </div>
    </>
  );
}
