"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Bell, Clock3 } from "lucide-react";
import {
  fixtureText,
  getAlert,
  getEpisode,
  listAlerts,
  listAlertHistory,
  listEpisodes,
  listObservations,
  type Alert,
  type AlertAction,
} from "@/features/clinical";
import { useWorkspace } from "@/lib/workspace";
import { ActionDialog } from "./action-dialog";
import {
  actionLabels,
  codes,
  formatWhen,
  freshness,
  priorities,
  sources,
  stateLabels,
  timelineLabels,
} from "./labels";
import "./alerts.css";

function AlertDetail({ alert }: { alert: Alert }) {
  const { t, lang, degraded } = useWorkspace();
  const [action, setAction] = useState<AlertAction | null>(null);
  const [notice, setNotice] = useState(false);
  const trigger = useRef<HTMLButtonElement | null>(null),
    heading = useRef<HTMLHeadingElement>(null);
  const episode = getEpisode(alert.episodeId);
  if (!episode) return null;
  const observed = alert.observationId
    ? listObservations(episode.id).find((o) => o.id === alert.observationId)
    : null;
  const prediction = alert.prediction;
  return (
    <section
      className="panel al-detail"
      aria-label={t("Alert detail", "Butiran amaran")}
    >
      <div className="al-pills">
        <span className={"priority " + alert.priority}>
          <i />
          {t(...priorities[alert.priority])}
        </span>
        <span className="tag">{t(...sources[alert.layer])}</span>
        <span className="tag">{t(...stateLabels[alert.state])}</span>
      </div>
      <h2 ref={heading} tabIndex={-1}>
        {t(
          alert.triggerSummary ?? "Reason unavailable",
          alert.triggerSummaryMs ?? "Sebab tidak tersedia",
        )}
      </h2>
      <Link className="patient-link" href={"/patients/" + episode.id}>
        {fixtureText(episode.displayLabel, lang)} · {episode.studyId}{" "}
        <ArrowRight size={13} />
      </Link>
      <dl className="al-meta">
        {[
          [t("Alert ID", "ID amaran"), alert.id.toUpperCase()],
          [
            t("Patient priority", "Keutamaan pesakit"),
            t(...priorities[episode.priority]),
          ],
          [
            t("Data freshness", "Kesegaran data"),
            t(...freshness[episode.freshness]) +
              " · " +
              formatWhen(episode.lastObservationAt, lang),
          ],
          [t("Opened", "Dibuka"), formatWhen(alert.createdAt, lang)],
          [
            t("Review due", "Semakan perlu dibuat"),
            formatWhen(alert.dueAt, lang),
          ],
          [t("Acknowledged", "Diakui"), formatWhen(alert.acknowledgedAt, lang)],
          [t("Resolved", "Diselesaikan"), formatWhen(alert.resolvedAt, lang)],
          ...(alert.layer === "rule"
            ? [
                [
                  t("Rule / policy", "Peraturan / dasar"),
                  [alert.ruleCode, alert.policyVersion]
                    .filter(Boolean)
                    .join(" · ") || t("Unavailable", "Tidak tersedia"),
                ],
              ]
            : []),
          [
            t("Linked observation", "Pemerhatian berkaitan"),
            observed
              ? formatWhen(observed.measuredAt, lang)
              : t("Unavailable", "Tidak tersedia"),
          ],
          [
            t("Assigned to", "Ditugaskan kepada"),
            alert.assigneeLabel ? fixtureText(alert.assigneeLabel, lang) : "—",
          ],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {alert.layer === "ai" && (
        <div className="al-inset">
          {prediction?.mode === "active" ? (
            <>
              <h3>
                {t("Simulated 24-hour AI risk", "Risiko AI 24 jam simulasi")} ·{" "}
                {(prediction.probability * 100).toFixed(1)}%
              </h3>
              <p>
                {prediction.modelVersion} ·{" "}
                {formatWhen(prediction.predictedAt, lang)}
              </p>
              <p>
                {t("Model contributions", "Sumbangan model")} (
                {prediction.outputSpace})
              </p>
              <ul>
                {prediction.contributors.slice(0, 5).map((i) => (
                  <li key={i.featureLabel}>
                    {fixtureText(i.featureLabel, lang)}{" "}
                    {i.contribution > 0 ? "+" : ""}
                    {i.contribution}
                  </li>
                ))}
              </ul>
              <p>
                {t(
                  "Attributions describe model output and cannot establish cause.",
                  "Atribusi menerangkan output model dan tidak menentukan punca.",
                )}
              </p>
            </>
          ) : (
            <p>
              {prediction?.mode === "silent"
                ? t(
                    "Silent mode · Predictions hidden",
                    "Mod senyap · Ramalan disembunyikan",
                  )
                : t("Prediction unavailable", "Ramalan tidak tersedia")}
            </p>
          )}
        </div>
      )}
      {!!alert.allowedActions.length && (
        <div className="al-actions">
          {alert.allowedActions.map((item, index) => (
            <button
              key={item}
              className={"btn " + (index === 0 ? "primary" : "")}
              disabled={degraded}
              onClick={(e) => {
                trigger.current = e.currentTarget;
                setNotice(false);
                setAction(item);
              }}
            >
              {t(...actionLabels[item])}
            </button>
          ))}
        </div>
      )}
      {notice && (
        <p role="status" className="al-inset">
          {t("Alert action saved.", "Tindakan amaran disimpan.")}
        </p>
      )}
      <div className="al-history">
        <h3>{t("Activity and audit", "Aktiviti dan audit")}</h3>
        <ol>
          {listAlertHistory(alert.id).map((event) => (
            <li key={event.id}>
              <strong>
                {timelineLabels[event.action]
                  ? t(...timelineLabels[event.action])
                  : event.action}
              </strong>
              <small>
                {event.actor === "Demo service"
                  ? t("Demo service", "Perkhidmatan demo")
                  : event.actor}{" "}
                · {formatWhen(event.at, lang)}
              </small>
              {event.summary && (
                <p>
                  {Object.keys(codes).reduce(
                    (s, k) => s.replace(k, t(...codes[k])),
                    event.summary,
                  )}
                </p>
              )}
            </li>
          ))}
        </ol>
      </div>
      {action && (
        <ActionDialog
          action={action}
          alert={alert}
          episode={episode}
          onClose={() => setAction(null)}
          onSaved={() => {
            setAction(null);
            setNotice(true);
          }}
          restoreFocus={() => {
            if (trigger.current?.isConnected) trigger.current.focus();
            else heading.current?.focus();
          }}
        />
      )}
    </section>
  );
}

export default function Alerts({
  id,
  episodeId,
}: {
  id?: string;
  episodeId?: string;
}) {
  const { t, lang } = useWorkspace();
  const [state, setState] = useState("active"),
    [layer, setLayer] = useState(""),
    [priority, setPriority] = useState(""),
    [patient, setPatient] = useState(""),
    [date, setDate] = useState(""),
    [assignment, setAssignment] = useState("");
  const all = listAlerts(episodeId);
  const episodes = new Map(listEpisodes().map((e) => [e.id, e]));
  const shown = all
    .filter(
      (a) =>
        (state === "all" ||
          (state === "active" ? a.state !== "resolved" : a.state === state)) &&
        (!layer || a.layer === layer) &&
        (!priority || a.priority === priority) &&
        (!patient || a.episodeId === patient) &&
        (!assignment || a.assigneeLabel === assignment) &&
        (!date ||
          new Date(Date.parse(a.createdAt) + 28800000)
            .toISOString()
            .slice(0, 10) === date),
    )
    .sort(
      (a, b) =>
        Number(b.priority === "red") - Number(a.priority === "red") ||
        a.createdAt.localeCompare(b.createdAt),
    );
  const selected = id ? getAlert(id) : null;
  const filters = (
    label: string,
    value: string,
    set: (s: string) => void,
    options: [string, string][],
  ) => (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => set(e.target.value)}
    >
      {options.map(([v, name]) => (
        <option key={v} value={v}>
          {name}
        </option>
      ))}
    </select>
  );
  if (id && !selected)
    return (
      <>
        <h1>{t("Alert unavailable", "Amaran tidak tersedia")}</h1>
        <Link href="/alerts">{t("Return to alerts", "Kembali ke amaran")}</Link>
      </>
    );
  if (
    episodeId === undefined &&
    id === undefined &&
    shown.length === 0 &&
    all.length === 0
  )
    return (
      <>
        <h1>{t("Alerts", "Amaran")}</h1>
        <p className="empty">
          {t("No alerts recorded", "Tiada amaran direkodkan")}
        </p>
      </>
    );
  const entries = (
    <div className="al-list">
      {shown.map((a) => {
        const e = episodes.get(a.episodeId);
        if (!e) return null;
        return (
          <Link
            key={a.id}
            className="al-row"
            href={"/alerts/" + a.id}
            aria-current={a.id === id ? "page" : undefined}
          >
            <div className="al-pills">
              <span className={"priority " + a.priority}>
                <i />
                {t(...priorities[a.priority])}
              </span>
              <span className="tag">{t(...sources[a.layer])}</span>
              <small>{t(...stateLabels[a.state])}</small>
            </div>
            <strong>
              {t(
                a.triggerSummary ?? "Reason unavailable",
                a.triggerSummaryMs ?? "Sebab tidak tersedia",
              )}
            </strong>
            <p>
              {fixtureText(e.displayLabel, lang)} · {e.studyId} · POD{" "}
              {e.postOpDay ?? "—"}
            </p>
            <small>
              <Clock3 size={12} /> {formatWhen(a.createdAt, lang)}
              {a.dueAt
                ? " · " + t("Due", "Tamat") + " " + formatWhen(a.dueAt, lang)
                : ""}
            </small>
          </Link>
        );
      })}
      {!shown.length && (
        <p className="empty">
          {t(
            "No alerts match these filters.",
            "Tiada amaran sepadan dengan penapis ini.",
          )}
        </p>
      )}
    </div>
  );
  return (
    <div className="alert-page">
      {!episodeId && (
        <div className="page-head">
          <div>
            {id && (
              <Link href="/alerts">
                <ArrowLeft size={14} /> {t("Alert queue", "Baris gilir amaran")}
              </Link>
            )}
            <h1>{t("Alerts", "Amaran")}</h1>
            <p>
              {t(
                "Review triggers, document actions and track alert outcomes.",
                "Semak pencetus, rekod tindakan dan jejak hasil amaran.",
              )}
            </p>
          </div>
        </div>
      )}
      <div className={"al-layout " + (id ? "al-selected" : "")}>
        <section className="panel al-queue">
          <div className="section-head">
            <div>
              <Bell size={17} />
              <h2>{t("Alert queue", "Baris gilir amaran")}</h2>
              <span className="counter">
                {all.filter((a) => a.state !== "resolved").length}
              </span>
            </div>
          </div>
          <div className="toolbar">
            {filters(t("Lifecycle", "Kitar hayat"), state, setState, [
              ["active", t("Active alerts", "Amaran aktif")],
              ["all", t("All states", "Semua status")],
              ...Object.entries(stateLabels).map(
                ([key, v]): [string, string] => [key, t(...v)],
              ),
            ])}
            {filters(t("Priority", "Keutamaan"), priority, setPriority, [
              ["", t("All priorities", "Semua keutamaan")],
              ["red", t(...priorities.red)],
              ["yellow", t(...priorities.yellow)],
            ])}
            {filters(t("Source", "Sumber"), layer, setLayer, [
              ["", t("All sources", "Semua sumber")],
              ["rule", t(...sources.rule)],
              ["ai", t(...sources.ai)],
            ])}
            {!episodeId &&
              filters(t("Patient", "Pesakit"), patient, setPatient, [
                ["", t("All patients", "Semua pesakit")],
                ...Array.from(episodes.values(), (e): [string, string] => [
                  e.id,
                  e.studyId,
                ]),
              ])}
            {filters(
              t("Assigned to", "Ditugaskan kepada"),
              assignment,
              setAssignment,
              [
                ["", t("All assignees", "Semua penerima")],
                ...Array.from(
                  new Set(
                    all
                      .map((a) => a.assigneeLabel)
                      .filter((x): x is string => !!x),
                  ),
                  (v): [string, string] => [v, fixtureText(v, lang)],
                ),
              ],
            )}
            <input
              type="date"
              aria-label={t("Opened date (MYT)", "Tarikh dibuka (MYT)")}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          {entries}
        </section>
        {selected && <AlertDetail key={selected.id} alert={selected} />}
        {!selected && !episodeId && shown[0] && (
          <AlertDetail key={shown[0].id} alert={shown[0]} />
        )}
      </div>
    </div>
  );
}
