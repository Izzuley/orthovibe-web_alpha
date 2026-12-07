"use client";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import { ArrowRight, PanelRightOpen, X } from "lucide-react";
import {
  fixtureText,
  getBaselineRanges,
  listAlerts,
  listObservations,
  type EpisodeSummary,
} from "@/features/clinical";
import { Trend } from "@/features/patients/observations";
import { chartGroups } from "@/features/patients/observation-data";
import {
  dateText,
  localized,
  measurementText,
  StatusBadges,
} from "@/features/patients/display";
import { priorities, stateLabels } from "@/features/alerts/labels";
import { useWorkspace } from "@/lib/workspace";

const measures = [chartGroups[0], chartGroups[2], chartGroups[4]] as const;
function PreviewContents({ episode }: { episode: EpisodeSummary }) {
  const { t, lang, degraded } = useWorkspace();
  const [selected, choose] = useState(0);
  const group = measures[selected],
    key = group.keys[0];
  const readings = listObservations(episode.id)
    .sort((a, b) => b.measuredAt.localeCompare(a.measuredAt))
    .slice(0, 6);
  const times = readings.map((o) =>
    Date.parse(o.measurements[key]?.measuredAt ?? o.measuredAt),
  );
  const alerts = listAlerts(episode.id).filter((a) => a.state !== "resolved");
  return (
    <Dialog.Content className="patient-peek pt-root">
      <header>
        <div className="peek-top">
          <span>
            <PanelRightOpen size={15} />
            {t("Patient preview", "Pratonton pesakit")}
          </span>
          <Dialog.Close
            className="review-icon"
            aria-label={t("Close patient preview", "Tutup pratonton pesakit")}
          >
            <X size={19} />
          </Dialog.Close>
        </div>
        <Dialog.Title>{fixtureText(episode.displayLabel, lang)}</Dialog.Title>
        <Dialog.Description>
          {episode.studyId} · {fixtureText(episode.procedure, lang)} · POD{" "}
          {episode.postOpDay ?? "—"}
        </Dialog.Description>
        <div className="peek-badges">
          <StatusBadges episode={episode} />
        </div>
      </header>
      <div className="peek-body">
        {degraded && (
          <p role="alert" className="warning">
            {t(
              "Showing last confirmed data.",
              "Data terakhir yang disahkan dipaparkan.",
            )}
          </p>
        )}
        <section>
          <h3>{t("Recent observations", "Pemerhatian terkini")}</h3>
          <p>
            {t("Last reading", "Bacaan terakhir")} ·{" "}
            {dateText(episode.lastObservationAt, lang)}
          </p>
          <div
            className="peek-select"
            role="group"
            aria-label={t("Preview measurement", "Ukuran pratonton")}
          >
            {measures.map((m, i) => (
              <button
                type="button"
                aria-pressed={i === selected}
                key={m.id}
                onClick={() => choose(i)}
              >
                {t(m.label[0], m.label[1])}
              </button>
            ))}
          </div>
          {readings.length ? (
            <>
              <Trend
                group={group}
                observations={readings}
                ranges={getBaselineRanges(episode.id)}
                domain={[
                  Math.min(...times),
                  Math.max(...times) + (times.length === 1 ? 1 : 0),
                ]}
              />
              <details className="peek-values">
                <summary>
                  {t("View recorded values", "Lihat nilai direkod")} (
                  {readings.length})
                </summary>
                <table>
                  <thead>
                    <tr>
                      <th>{t("Measured (MYT)", "Diukur (MYT)")}</th>
                      <th>{group.unit}</th>
                      <th>{t("Quality", "Kualiti")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {readings.map((o) => {
                      const m = o.measurements[key];
                      return (
                        <tr key={o.id}>
                          <td>
                            {dateText(m?.measuredAt ?? o.measuredAt, lang)}
                          </td>
                          <td>{measurementText(m, t)}</td>
                          <td>{localized(m?.quality ?? "missing", t)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </details>
            </>
          ) : (
            <p className="peek-empty">
              {t("No observations recorded.", "Tiada pemerhatian direkodkan.")}
            </p>
          )}
        </section>
        <section>
          <h3>
            {t("Unresolved alerts", "Amaran belum selesai")}{" "}
            <span className="counter">{alerts.length}</span>
          </h3>
          {alerts.map((a) => (
            <Link className="peek-alert" href={"/alerts/" + a.id} key={a.id}>
              <span className={"priority " + a.priority}>
                <i />
                {t(...priorities[a.priority])}
              </span>
              <strong>
                {t(
                  a.triggerSummary ?? "Trigger unavailable",
                  a.triggerSummaryMs ?? "Pencetus tidak tersedia",
                )}
              </strong>
              <small>
                {t(...stateLabels[a.state])} · {dateText(a.createdAt, lang)}
              </small>
              <ArrowRight size={15} />
            </Link>
          ))}
          {!alerts.length && (
            <p className="peek-empty">
              {t(
                "No unresolved alerts recorded.",
                "Tiada amaran belum selesai direkodkan.",
              )}
            </p>
          )}
        </section>
      </div>
      <div className="peek-footer">
        <Dialog.Close className="btn">
          {t("Back to ward", "Kembali ke wad")}
        </Dialog.Close>
        <Link className="btn primary" href={"/patients/" + episode.id}>
          {t("Open patient record", "Buka rekod pesakit")}
          <ArrowRight size={16} />
        </Link>
      </div>
    </Dialog.Content>
  );
}

export function PatientPreview({ episode }: { episode: EpisodeSummary }) {
  const { t } = useWorkspace();
  const label =
    t("Preview patient", "Pratonton pesakit") + " " + episode.studyId;
  return (
    <Dialog.Root>
      <Dialog.Trigger className="peek-trigger" aria-label={label} title={label}>
        <PanelRightOpen size={16} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="review-overlay" />
        <PreviewContents episode={episode} />
      </Dialog.Portal>
    </Dialog.Root>
  );
}
