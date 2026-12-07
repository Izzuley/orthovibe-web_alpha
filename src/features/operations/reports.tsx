"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { listEpisodes } from "@/features/clinical";
import { useWorkspace } from "@/lib/workspace";
import { Empty, Heading, issue, Modal, SaveForm, value, word } from "./common";
import { operations as api } from "./service";
import type { Scope } from "./records";

export default function Reports() {
  const { t, role, lang, degraded } = useWorkspace();
  const [scope, setScope] = useState<Scope>({
      from: "2026-11-23",
      to: "2026-12-06",
    }),
    [error, setError] = useState(""),
    [exporting, setExporting] = useState(false),
    [exported, setExported] = useState(false);
  const report = api.report(scope);
  const episodes = role === "data_manager" ? [] : listEpisodes();
  function download() {
    const csv = api.exportReport(scope);
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "orthovibe-synthetic-report.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const metrics = [
    [t("Active episodes", "Episod aktif"), report.active],
    [t("Completed episodes", "Episod selesai"), report.completed],
    [t("Alerts created", "Amaran dicipta"), report.red + report.yellow],
    [
      t("Mean acknowledgement", "Purata masa pengakuan"),
      report.acknowledged
        ? (report.totalAckMinutes / report.acknowledged).toLocaleString(lang, {
            maximumFractionDigits: 1,
          }) + " min"
        : "—",
    ],
  ];
  return (
    <div className="ops-area">
      <Heading
        title={t("Reports", "Laporan")}
        sub={t(
          "Operational activity for the synthetic virtual ward.",
          "Aktiviti operasi untuk wad maya sintetik.",
        )}
      >
        {["pi", "data_manager"].includes(role) && (
          <button
            className="btn primary"
            disabled={degraded}
            onClick={() => setExporting(true)}
          >
            <Download size={16} />
            {t("Export CSV", "Eksport CSV")}
          </button>
        )}
      </Heading>
      <form
        className="panel toolbar ops-filter"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const next = {
            from: value(data, "from"),
            to: value(data, "to"),
            episodeId: value(data, "episode") || undefined,
          };
          try {
            api.report(next);
            setScope(next);
            setError("");
            setExported(false);
          } catch (e) {
            setError(issue(e, t));
          }
        }}
      >
        <label>
          {t("From (MYT)", "Dari (MYT)")}
          <input type="date" name="from" defaultValue={scope.from} required />
        </label>
        <label>
          {t("To (MYT)", "Hingga (MYT)")}
          <input type="date" name="to" defaultValue={scope.to} required />
        </label>
        {role !== "data_manager" && (
          <label>
            {t("Episode", "Episod")}
            <select name="episode">
              <option value="">
                {t("All authorized episodes", "Semua episod dibenarkan")}
              </option>
              {episodes.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.studyId}
                </option>
              ))}
            </select>
          </label>
        )}
        <button className="btn">{t("Apply filters", "Guna penapis")}</button>
        {error && <p role="alert">{error}</p>}
      </form>
      {exported && (
        <p className="ops-notice" role="status">
          {t("Synthetic report exported.", "Laporan sintetik dieksport.")}
        </p>
      )}
      <div className="ops-counters panel">
        {metrics.map(([name, count]) => (
          <div key={name}>
            <small>{name}</small>
            <strong>{count}</strong>
          </div>
        ))}
      </div>
      <section className="panel">
        <div className="section-head">
          <h2>{t("Observations and alerts", "Pemerhatian dan amaran")}</h2>
          <span>
            {scope.from} → {scope.to} MYT
          </span>
        </div>
        <p className="ops-copy">
          {t("Red", "Merah")} {report.red} · {t("Yellow", "Kuning")}{" "}
          {report.yellow} · {t("Rules", "Peraturan")} {report.rule} ·{" "}
          {t("AI", "AI")} {report.ai}. {t("Acknowledged", "Diakui")}{" "}
          {report.acknowledged} / {report.red + report.yellow}.{" "}
          {t(
            "Episode counts reflect the current snapshot.",
            "Kiraan episod mencerminkan keadaan semasa.",
          )}
        </p>
        {!!report.daily.length && (
          <div aria-hidden="true" className="ops-chart">
            <ResponsiveContainer width="100%" height={205} minWidth={0}>
              <BarChart
                data={report.daily}
                accessibilityLayer={false}
                maxBarSize={39}
              >
                <CartesianGrid vertical={false} stroke="#e1eaeb" />
                <XAxis
                  dataKey="day"
                  tickFormatter={(v: string) => v.slice(5)}
                  style={{ fontSize: 12 }}
                />
                <YAxis allowDecimals={false} style={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="observations"
                  isAnimationActive={false}
                  name={t("Observations", "Pemerhatian")}
                  fill="#126b78"
                  radius={[3, 3, 0, 0]}
                />
                <Bar
                  dataKey="alerts"
                  isAnimationActive={false}
                  name={t("New alerts", "Amaran baharu")}
                  fill="#617481"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        <details className="ops-copy">
          <summary>{t("Daily counts table", "Jadual kiraan harian")}</summary>
          {report.daily.length ? (
            <div
              className="table-wrap"
              role="region"
              tabIndex={0}
              aria-label={t("Daily counts", "Kiraan harian")}
            >
              <table>
                <thead>
                  <tr>
                    <th>{t("MYT day", "Hari MYT")}</th>
                    <th>{t("Observations", "Pemerhatian")}</th>
                    <th>{t("New alerts", "Amaran baharu")}</th>
                  </tr>
                </thead>
                <tbody>
                  {report.daily.map((d) => (
                    <tr key={d.day}>
                      <td>{d.day}</td>
                      <td>{d.observations}</td>
                      <td>{d.alerts}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>
              {t("No records in this period.", "Tiada rekod dalam tempoh ini.")}
            </Empty>
          )}
        </details>
      </section>
      <section className="panel">
        <div className="section-head">
          <h2>{t("Task adherence", "Pematuhan tugas")}</h2>
        </div>
        <p className="ops-copy">
          {t(
            "Completed / eligible scheduled tasks. Late completions remain included.",
            "Tugas selesai / tugas berjadual yang layak. Penyelesaian lewat turut dikira.",
          )}{" "}
          {t("Episodes missing a schedule", "Episod tanpa jadual")} ·{" "}
          {report.unreportedSchedules}
        </p>
        <div
          className="table-wrap"
          role="region"
          tabIndex={0}
          aria-label={t("Task adherence table", "Jadual pematuhan tugas")}
        >
          <table>
            <thead>
              <tr>
                {[
                  t("Task", "Tugas"),
                  t("Completed / eligible", "Selesai / layak"),
                  t("Late", "Lewat"),
                  t("Missed", "Terlepas"),
                  t("Unknown", "Tidak diketahui"),
                  t("Schedule version", "Versi jadual"),
                ].map((v) => (
                  <th key={v}>{v}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.adherence.map((a) => (
                <tr key={a.kind}>
                  <td>{word(a.kind, t)}</td>
                  <td>
                    {a.eligible === null
                      ? t("Unavailable", "Tidak tersedia")
                      : a.eligible === 0
                        ? t("Not applicable", "Tidak berkenaan")
                        : a.completed + " / " + a.eligible}
                  </td>
                  <td>{a.eligible === null ? "—" : a.late}</td>
                  <td>{a.eligible === null ? "—" : a.missed}</td>
                  <td>{a.eligible === null ? "—" : a.unknown}</td>
                  <td>{a.scheduleVersion}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel ops-copy">
        <h2>{t("Clinical outcomes", "Hasil klinikal")}</h2>
        <p>
          {t(
            "No adjudicated outcomes available.",
            "Tiada hasil yang telah disahkan.",
          )}
        </p>
      </section>
      {exporting && (
        <Modal
          title={t("Export synthetic report", "Eksport laporan sintetik")}
          description={t(
            "Review the scope before downloading aggregate counts.",
            "Semak skop sebelum memuat turun kiraan agregat.",
          )}
          close={() => setExporting(false)}
        >
          <p>
            {scope.from} → {scope.to} MYT ·{" "}
            {scope.episodeId
              ? t("One authorized episode", "Satu episod dibenarkan")
              : t("All authorized episodes", "Semua episod dibenarkan")}
          </p>
          <SaveForm
            onSave={download}
            done={() => {
              setExporting(false);
              setExported(true);
            }}
            close={() => setExporting(false)}
            label={t("Confirm export", "Sahkan eksport")}
          />
        </Modal>
      )}
    </div>
  );
}
