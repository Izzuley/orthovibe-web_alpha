"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { useWorkspace } from "@/lib/workspace";
import { getAudit, myTime, staffRoles } from "@/lib/runtime";
import { Badge, Heading, Modal, SaveForm, value, word } from "./common";
import { operations as api } from "./service";
import type { Staff, StaffRole } from "./records";

export default function Admin() {
  const { t, lang, role, degraded, lastSuccess, session, refresh } =
    useWorkspace();
  const [selected, select] = useState<Staff | "new" | null>(null),
    [notice, setNotice] = useState(false);
  const row = selected === "new" ? null : selected;
  if (role === "technical_support")
    return (
      <>
        <Heading
          title={t("Service status", "Status perkhidmatan")}
          sub={t(
            "Sanitized synthetic service diagnostics.",
            "Diagnostik perkhidmatan sintetik yang ditapis.",
          )}
        />
        <section className="panel ops-copy">
          <h2>
            {degraded ? t("Degraded", "Terganggu") : t("Available", "Tersedia")}
          </h2>
          <p>
            {t("Last successful refresh", "Kemas kini berjaya terakhir")} ·{" "}
            {myTime(lastSuccess, lang, true)} MYT
          </p>
          <button className="btn" onClick={refresh}>
            {t("Refresh status", "Muat semula status")}
          </button>
        </section>
      </>
    );
  return (
    <div className="ops-area">
      <Heading
        title={t("Administration", "Pentadbiran")}
        sub={t(
          "Review staff roles and synthetic account access.",
          "Semak peranan kakitangan dan akses akaun sintetik.",
        )}
      >
        {role === "administrator" && (
          <button
            className="btn primary"
            disabled={degraded}
            onClick={() => select("new")}
          >
            <UserPlus size={16} />
            {t("Add staff", "Tambah kakitangan")}
          </button>
        )}
      </Heading>
      {notice && (
        <p className="ops-notice" role="status">
          {t("Staff access saved.", "Akses kakitangan disimpan.")}
        </p>
      )}
      <section className="panel table-wrap">
        <table>
          <thead>
            <tr>
              {[
                t("Staff member", "Kakitangan"),
                t("Role", "Peranan"),
                t("Team", "Pasukan"),
                t("Status", "Status"),
                t("Actions", "Tindakan"),
              ].map((s) => (
                <th key={s}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {api.staff().map((s) => (
              <tr key={s.id}>
                <td>
                  <div className="staff-identity">
                    <span aria-hidden="true">
                      {s.name
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((part) => part[0])
                        .join("")}
                    </span>
                    <strong>{s.name}</strong>
                  </div>
                </td>
                <td>{word(s.role, t)}</td>
                <td>{s.team}</td>
                <td>
                  <Badge value={s.active ? "active" : "inactive"} />
                </td>
                <td>
                  <button className="btn" onClick={() => select(s)}>
                    {role === "administrator" && s.id !== session?.userId
                      ? t("Manage access", "Urus akses")
                      : t("View audit", "Lihat audit")}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {selected && (
        <Modal
          title={row ? row.name : t("Add staff", "Tambah kakitangan")}
          description={t(
            "Review and confirm any synthetic access changes.",
            "Semak dan sahkan perubahan akses sintetik.",
          )}
          close={() => select(null)}
        >
          {role === "administrator" && row?.id !== session?.userId && (
            <SaveForm
              onSave={(data) => {
                const input = {
                  name: value(data, "name"),
                  role: value(data, "role") as StaffRole,
                  team: value(data, "team"),
                };
                if (row)
                  api.updateStaff(row.id, row.version, {
                    ...input,
                    active: value(data, "status") === "active",
                  });
                else api.createStaff(input);
              }}
              close={() => select(null)}
              done={() => {
                select(null);
                setNotice(true);
                void refresh();
              }}
              label={t("Confirm access", "Sahkan akses")}
            >
              <label>
                {t("Staff name", "Nama kakitangan")}
                <input
                  name="name"
                  required
                  maxLength={80}
                  defaultValue={row?.name}
                />
              </label>
              <label>
                {t("Role", "Peranan")}
                <select
                  name="role"
                  defaultValue={row?.role ?? "research_nurse"}
                >
                  {staffRoles.map((r) => (
                    <option value={r} key={r}>
                      {word(r, t)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("Team", "Pasukan")}
                <input
                  name="team"
                  required
                  maxLength={80}
                  defaultValue={row?.team ?? "ACL Ward"}
                />
              </label>
              {row && (
                <label>
                  {t("Status", "Status")}
                  <select
                    name="status"
                    defaultValue={row.active ? "active" : "inactive"}
                  >
                    <option value="active">{word("active", t)}</option>
                    <option value="inactive">{word("inactive", t)}</option>
                  </select>
                </label>
              )}
            </SaveForm>
          )}
          {row && (
            <section className="ops-context">
              <h3>{t("Access audit", "Audit akses")}</h3>
              {getAudit("staff", row.id).length === 0 ? (
                <p>
                  {t(
                    "No changes recorded in this session.",
                    "Tiada perubahan direkod dalam sesi ini.",
                  )}
                </p>
              ) : (
                <ul>
                  {getAudit("staff", row.id).map((e) => (
                    <li key={e.id}>
                      {word(e.action, t)} · {e.actor} ·{" "}
                      {myTime(e.at, lang, true)} MYT
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </Modal>
      )}
    </div>
  );
}
