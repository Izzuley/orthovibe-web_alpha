"use client";

import { useState } from "react";
import { BookOpen } from "lucide-react";
import { getEpisode } from "@/features/clinical";
import { useWorkspace } from "@/lib/workspace";
import { now } from "@/lib/runtime";
import Link from "next/link";
import Admin from "./admin";
import { Consultations } from "./consultations";
import { AssignVideo, Rehabilitation } from "./rehabilitation";
import Reports from "./reports";
import { Badge, Empty, stamp, videoTitle } from "./common";
import { operations as api } from "./service";
import "./operations.css";

export function UpcomingConsultation({ episodeId }: { episodeId: string }) {
  const { t, lang } = useWorkspace();
  const appointment = api
    .consultations(episodeId)
    .filter((a) => a.status === "scheduled" && a.startAt >= now())
    .sort((a, b) => a.startAt.localeCompare(b.startAt))[0];
  return (
    <section className="panel ops-copy">
      <h2>{t("Upcoming consultation", "Konsultasi akan datang")}</h2>
      {appointment ? (
        <>
          <p>
            {stamp(appointment.startAt, lang)} · {appointment.clinicianLabel}
          </p>
          <Link href={"/patients/" + episodeId + "?tab=care"}>
            {t("View agenda", "Lihat agenda")}
          </Link>
        </>
      ) : (
        <p>{t("No upcoming appointments", "Tiada janji temu akan datang")}</p>
      )}
    </section>
  );
}

export function PatientCare({ episodeId }: { episodeId: string }) {
  const { t, lang, role, refresh, degraded } = useWorkspace();
  const [assign, setAssign] = useState(false),
    [saved, setSaved] = useState(false);
  const records = api.assignments(episodeId),
    videos = api.videos();
  return (
    <div className="ops-area">
      <section className="panel">
        <div className="section-head">
          <h2>{t("Rehabilitation assignments", "Tugasan rehabilitasi")}</h2>
          {["research_nurse", "surgeon"].includes(role) &&
            getEpisode(episodeId)?.state === "active" && (
              <button
                className="btn"
                disabled={degraded}
                onClick={() => setAssign(true)}
              >
                <BookOpen size={16} />
                {t("Assign video", "Tugaskan video")}
              </button>
            )}
        </div>
        {saved && (
          <p className="ops-notice" role="status">
            {t("Video assigned.", "Video ditugaskan.")}
          </p>
        )}
        {records.length ? (
          <div
            className="table-wrap"
            role="region"
            tabIndex={0}
            aria-label={t(
              "Rehabilitation assignment history",
              "Sejarah tugasan rehabilitasi",
            )}
          >
            <table>
              <thead>
                <tr>
                  {[
                    t("Video", "Video"),
                    t("Status", "Status"),
                    t("Assigned", "Ditugaskan"),
                    t("Viewed", "Ditonton"),
                    t("Completed", "Selesai"),
                  ].map((v) => (
                    <th key={v}>{v}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {records.map((a) => {
                  const video = videos.find((v) => v.id === a.videoId);
                  return (
                    <tr key={a.id}>
                      <td>
                        {video
                          ? videoTitle(video, t)
                          : t("Unavailable", "Tidak tersedia")}
                      </td>
                      <td>
                        <Badge value={a.status} />
                      </td>
                      <td>{stamp(a.assignedAt, lang)}</td>
                      <td>{a.viewedAt ? stamp(a.viewedAt, lang) : "—"}</td>
                      <td>
                        {a.completedAt ? stamp(a.completedAt, lang) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>{t("No assigned videos.", "Tiada video ditugaskan.")}</Empty>
        )}
      </section>
      <Consultations episodeId={episodeId} />
      {assign && (
        <AssignVideo
          episodeId={episodeId}
          close={() => setAssign(false)}
          done={() => {
            setAssign(false);
            setSaved(true);
            void refresh();
          }}
        />
      )}
    </div>
  );
}

export default function Operations({ page }: { page: string }) {
  if (page === "rehabilitation") return <Rehabilitation />;
  if (page === "consultations") return <Consultations />;
  if (page === "reports") return <Reports />;
  return <Admin />;
}
