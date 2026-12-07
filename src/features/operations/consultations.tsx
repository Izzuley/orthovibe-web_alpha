"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarPlus, Clock3, Video } from "lucide-react";
import Link from "next/link";
import { fixtureText, getEpisode, listEpisodes } from "@/features/clinical";
import { now } from "@/lib/runtime";
import { useWorkspace } from "@/lib/workspace";
import {
  Badge,
  Empty,
  formatDay,
  Heading,
  Modal,
  SaveForm,
  stamp,
  value,
  word,
} from "./common";
import { fromMYT, operations as api, toMYT } from "./service";
import type { Appointment, AppointmentStatus } from "./records";

type Edit =
  | "schedule"
  | "reschedule"
  | "cancelled"
  | "completed"
  | "no_show"
  | "details";
const editLabels: Record<Edit, [string, string]> = {
  schedule: ["Schedule consultation", "Jadualkan konsultasi"],
  reschedule: ["Reschedule", "Jadualkan semula"],
  cancelled: ["Cancel appointment", "Batalkan janji temu"],
  completed: ["Record completion", "Rekod penyelesaian"],
  no_show: ["Mark no-show", "Tanda tidak hadir"],
  details: ["Appointment details", "Butiran janji temu"],
};

function AppointmentDialog({
  mode,
  row,
  episodeId,
  close,
  done,
  write,
}: {
  mode: Edit;
  row?: Appointment;
  episodeId?: string;
  write: boolean;
  close: () => void;
  done: () => void;
}) {
  const { t, lang, degraded } = useWorkspace();
  const [edit, setEdit] = useState(mode),
    target = row?.episodeId ?? episodeId;
  const patient = target ? getEpisode(target) : null;
  const slotStart = row ? toMYT(row.startAt) : "";
  const slotEnd = row ? toMYT(row.endAt) : "";
  const booking = edit === "schedule" || edit === "reschedule";
  function save(data: FormData) {
    if (edit === "schedule")
      api.schedule({
        episodeId: target ?? value(data, "patient"),
        clinicianId: value(data, "clinician"),
        startAt: fromMYT(value(data, "start")),
        endAt: fromMYT(value(data, "end")),
        note: value(data, "note"),
      });
    if (row && edit === "reschedule")
      api.reschedule(row.id, row.version, {
        startAt: fromMYT(value(data, "start")),
        endAt: fromMYT(value(data, "end")),
        reason: value(data, "reason"),
      });
    if (row && ["cancelled", "completed", "no_show"].includes(edit))
      api.finishAppointment(
        row.id,
        row.version,
        edit as Exclude<AppointmentStatus, "scheduled">,
        value(data, "reason"),
      );
  }
  return (
    <Modal
      title={t(...editLabels[edit])}
      description={t(
        "All times use Asia/Kuala_Lumpur (MYT).",
        "Semua masa menggunakan Asia/Kuala_Lumpur (MYT).",
      )}
      close={close}
    >
      {patient && (
        <p className="ops-context">
          <Link href={"/patients/" + patient.id}>
            {fixtureText(patient.displayLabel, lang)} · {patient.studyId}
          </Link>
        </p>
      )}
      {edit === "details" && row ? (
        <>
          <div className="ops-context">
            <Badge value={row.status} />
            <p>
              {row.clinicianLabel} · {stamp(row.startAt, lang)} –{" "}
              {stamp(row.endAt, lang)}
            </p>
            {[row.note, row.reason, row.outcome]
              .filter(Boolean)
              .map((note, i) => (
                <p key={i}>{word(note, t)}</p>
              ))}
          </div>
          <p className="ops-join">
            <Video size={16} />
            {t(
              "Join call unavailable in this demo",
              "Sertai panggilan tidak tersedia dalam demo ini",
            )}
          </p>
          <h3>{t("Recorded activity", "Aktiviti direkod")}</h3>
          <ul>
            {api.history(row.id).map((e) => (
              <li key={e.id}>
                {word(e.action, t)} · {e.actor} · {stamp(e.at, lang)}
              </li>
            ))}
          </ul>
          {write && row.status === "scheduled" && (
            <div className="ops-footer">
              {(
                ["reschedule", "cancelled", "completed", "no_show"] as const
              ).map((item) => (
                <button
                  key={item}
                  className="btn"
                  disabled={
                    degraded ||
                    (["completed", "no_show"].includes(item) &&
                      row.startAt > now())
                  }
                  onClick={() => setEdit(item)}
                >
                  {t(...editLabels[item])}
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <SaveForm
          onSave={save}
          done={done}
          close={close}
          label={t("Confirm", "Sahkan")}
        >
          {edit === "schedule" && !target && (
            <label>
              {t("Patient episode", "Episod pesakit")}
              <select name="patient" required defaultValue="">
                <option value="" disabled>
                  {t("Select episode", "Pilih episod")}
                </option>
                {listEpisodes()
                  .filter((e) => e.state === "active")
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.studyId} · {fixtureText(e.displayLabel, lang)}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {edit === "schedule" && (
            <label>
              {t("Clinician", "Klinisian")}
              <select name="clinician" required defaultValue="">
                <option value="" disabled>
                  {t("Select clinician", "Pilih klinisian")}
                </option>
                {api.clinicians().map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {booking && (
            <div className="ops-grid">
              <label>
                {t("Start (MYT)", "Mula (MYT)")}
                <input
                  type="datetime-local"
                  name="start"
                  defaultValue={slotStart}
                  required
                />
              </label>
              <label>
                {t("End (MYT)", "Tamat (MYT)")}
                <input
                  type="datetime-local"
                  name="end"
                  defaultValue={slotEnd}
                  required
                />
              </label>
            </div>
          )}
          {edit === "schedule" ? (
            <label>
              {t("Notes (optional)", "Catatan (pilihan)")}
              <textarea name="note" maxLength={400} />
            </label>
          ) : (
            <label>
              {edit === "completed"
                ? t("Outcome note", "Catatan hasil")
                : t("Reason", "Sebab")}
              <textarea name="reason" required maxLength={400} />
            </label>
          )}
        </SaveForm>
      )}
    </Modal>
  );
}

export function Consultations({ episodeId }: { episodeId?: string }) {
  const { t, lang, role, degraded, refresh } = useWorkspace(),
    router = useRouter(),
    params = useSearchParams();
  const [scope, setScope] = useState(episodeId ? "all" : "upcoming"),
    [status, setStatus] = useState(""),
    [open, setOpen] = useState<Edit | null>(null),
    [selected, setSelected] = useState<Appointment | null>(null),
    [saved, setSaved] = useState(false);
  const write = role === "research_nurse" || role === "surgeon";
  const deep = episodeId && params.get("action") === "schedule";
  const mode = open || (deep && write ? "schedule" : null);
  const rows = api
    .consultations(episodeId)
    .filter(
      (a) =>
        (!status || a.status === status) &&
        (scope === "all" ||
          (scope === "upcoming"
            ? a.status === "scheduled" && a.startAt >= now()
            : a.status !== "scheduled" || a.startAt < now())),
    )
    .sort((a, b) => a.startAt.localeCompare(b.startAt));
  const groups = Array.from(
    new Set(rows.map((a) => toMYT(a.startAt).slice(0, 10))),
  );
  function close() {
    setOpen(null);
    if (deep)
      router.replace("/patients/" + episodeId + "?tab=care", { scroll: false });
  }
  function done() {
    close();
    setSaved(true);
    void refresh();
  }
  const add = write && (
    <button
      className="btn primary"
      disabled={
        degraded || (!!episodeId && getEpisode(episodeId)?.state !== "active")
      }
      onClick={() => {
        setSelected(null);
        setOpen("schedule");
      }}
    >
      <CalendarPlus size={16} />
      {t(...editLabels.schedule)}
    </button>
  );
  return (
    <div className="ops-area">
      {episodeId ? (
        <div className="section-head">
          <h2>{t("Consultations", "Konsultasi")}</h2>
          {add}
        </div>
      ) : (
        <Heading
          title={t("Consultations", "Konsultasi")}
          sub={t(
            "Manage the virtual ward agenda in Malaysia Time.",
            "Urus agenda wad maya dalam Waktu Malaysia.",
          )}
        >
          {add}
        </Heading>
      )}
      <section className="panel ops-list">
        <div className="toolbar">
          <select
            aria-label={t("Time scope", "Skop masa")}
            value={scope}
            onChange={(e) => setScope(e.target.value)}
          >
            {[
              ["upcoming", "Upcoming", "Akan datang"],
              ["past", "Past and closed", "Lalu dan ditutup"],
              ["all", "All appointments", "Semua janji temu"],
            ].map(([v, en, ms]) => (
              <option key={v} value={v}>
                {t(en, ms)}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Appointment status", "Status janji temu")}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">{t("All statuses", "Semua status")}</option>
            {["scheduled", "completed", "cancelled", "no_show"].map((v) => (
              <option value={v} key={v}>
                {word(v, t)}
              </option>
            ))}
          </select>
        </div>
        {saved && (
          <p className="ops-notice" role="status">
            {t("Appointment saved.", "Janji temu disimpan.")}
          </p>
        )}
        {groups.map((day) => (
          <section key={day} className="ops-day">
            <h3>{formatDay(day, lang)}</h3>
            {rows
              .filter((a) => toMYT(a.startAt).startsWith(day))
              .map((a) => {
                const patient = getEpisode(a.episodeId);
                return (
                  <div className="ops-appointment" key={a.id}>
                    <span>
                      <Clock3 size={15} />
                      {toMYT(a.startAt).slice(11)}–{toMYT(a.endAt).slice(11)}{" "}
                      MYT
                    </span>
                    <div>
                      {patient && (
                        <Link href={"/patients/" + patient.id}>
                          {patient.studyId} ·{" "}
                          {fixtureText(patient.displayLabel, lang)}
                        </Link>
                      )}
                      <small>{a.clinicianLabel}</small>
                    </div>
                    <Badge value={a.status} />
                    <button
                      className="btn"
                      onClick={() => {
                        setSelected(a);
                        setOpen("details");
                      }}
                    >
                      {t("View details", "Lihat butiran")}
                    </button>
                  </div>
                );
              })}
          </section>
        ))}
        {!rows.length && (
          <Empty>
            {t(
              "No appointments in this view.",
              "Tiada janji temu dalam paparan ini.",
            )}
          </Empty>
        )}
      </section>
      {mode && (
        <AppointmentDialog
          key={mode}
          mode={mode}
          row={selected ?? undefined}
          episodeId={episodeId}
          write={write}
          close={close}
          done={done}
        />
      )}
    </div>
  );
}
