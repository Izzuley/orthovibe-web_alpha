"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronRight,
  FlaskConical,
  Globe2,
  Hospital,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeft,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useWorkspace } from "@/lib/workspace";
import {
  canVisit,
  getScenario,
  homeFor,
  myTime,
  setScenario,
  staffRoles,
  syntheticEnabled,
  type Role,
  type Scenario,
} from "@/lib/runtime";
import WorkspaceSearch from "./workspace-search";
import Ward from "@/features/ward";
import Patients from "@/features/patients";
import Alerts from "@/features/alerts";
import Operations from "@/features/operations";
import { listAlerts } from "@/features/clinical";
import { Button } from "./ui/button";
const nav = [
  ["ward", "Ward overview", "Gambaran wad", LayoutDashboard],
  ["patients", "Patients", "Pesakit", Users],
  ["alerts", "Alerts", "Amaran", Bell],
  ["rehabilitation", "Rehabilitation", "Rehabilitasi", BookOpen],
  ["consultations", "Consultations", "Konsultasi", CalendarDays],
  ["reports", "Reports", "Laporan", ChartNoAxesColumn],
  ["admin", "Administration", "Pentadbiran", ShieldCheck],
  ["settings", "Settings", "Tetapan", Settings],
] as const;
const roles = {
  research_nurse: ["Research nurse", "Jururawat penyelidikan"],
  surgeon: ["Surgeon", "Pakar bedah"],
  pi: ["Principal investigator", "Penyelidik utama"],
  data_manager: ["Data manager", "Pengurus data"],
  administrator: ["Administrator", "Pentadbir"],
  technical_support: ["Technical support", "Sokongan teknikal"],
  patient: ["Patient", "Pesakit"],
} as const;
function Brand() {
  return (
    <div className="brand">
      <span>
        <Activity size={26} />
      </span>
      Ortho<b>VIBE</b>
    </div>
  );
}
function Demo() {
  const { t } = useWorkspace();
  return (
    <span className="demo">
      <FlaskConical size={14} />
      {t(
        "Synthetic data · Development only",
        "Data sintetik · Pembangunan sahaja",
      )}
    </span>
  );
}
export default function Shell() {
  const w = useWorkspace(),
    { session, role, t } = w,
    router = useRouter(),
    pathname = usePathname(),
    [choice, choose] = useState<Role>("research_nurse"),
    dialog = useRef<HTMLDialogElement>(null);
  const [raw, id, extra] = pathname.split("/").filter(Boolean),
    key = !raw || raw === "login" ? homeFor(role).slice(1) : raw;
  const current = nav.find((n) => n[0] === key),
    roleLabel = t(...(roles[role] as [string, string]));
  const language = (
    <button
      className="btn ghost"
      onClick={() => w.setLang(w.lang === "en" ? "ms" : "en")}
      aria-label={w.lang === "en" ? "Bahasa Malaysia" : "English"}
    >
      <Globe2 size={16} />
      {w.lang === "en" ? "BM" : "EN"}
    </button>
  );
  if (!session)
    return (
      <main className="login">
        <div className="login-left">
          <Brand />
          <div>
            <Hospital size={42} />
            <h1>{t("Clinician workspace", "Ruang kerja klinikal")}</h1>
            <p>
              {t(
                "A virtual ward for postoperative ACL monitoring.",
                "Wad maya untuk pemantauan selepas pembedahan ACL.",
              )}
            </p>
          </div>
          <strong>GUTS · UKM / HCTM</strong>
        </div>
        <div className="login-right">
          {language}
          <div>
            <Demo />
            <h2>{t("Staff sign-in", "Log masuk kakitangan")}</h2>
            <p>
              {t(
                "Choose a demo role to enter the synthetic workspace.",
                "Pilih peranan demo untuk memasuki ruang kerja sintetik.",
              )}
            </p>
            {w.expired && (
              <p role="alert">{t("Session expired", "Sesi tamat")}</p>
            )}
            <label>
              {t("Demo role", "Peranan demo")}
              <select
                value={choice}
                onChange={(e) => choose(e.target.value as Role)}
              >
                {staffRoles.map((r) => (
                  <option key={r} value={r}>
                    {t(...(roles[r] as [string, string]))}
                  </option>
                ))}
              </select>
            </label>
            <Button
              disabled={!syntheticEnabled()}
              onClick={() => {
                w.enter(choice);
                if (!raw || raw === "login") router.replace(homeFor(choice));
              }}
            >
              {t("Enter workspace", "Masuk ruang kerja")}
              <ArrowRight size={16} />
            </Button>
            {!syntheticEnabled() && (
              <p role="alert">
                {t("Live access unavailable", "Akses langsung tidak tersedia")}
              </p>
            )}
          </div>
        </div>
      </main>
    );
  const navItem = (n: (typeof nav)[number]) => {
    const [route, en, ms, Icon] = n;
    return (
      <Link
        key={route}
        aria-current={route === key ? "page" : undefined}
        href={"/" + route}
        onClick={() => dialog.current?.close()}
      >
        <Icon size={18} />
        {t(en, ms)}
        {route === "alerts" && w.lastSuccess && (
          <span className="nav-count">
            {listAlerts().filter((a) => a.state !== "resolved").length}
          </span>
        )}
      </Link>
    );
  };
  const sidebar = (
    <>
      <Brand />
      <div className="unit">
        <Hospital size={19} />
        <div>
          GUTS{" "}
          <small>{t("Orthopaedic virtual ward", "Wad maya ortopedik")}</small>
        </div>
      </div>
      <nav aria-label={t("Workspace navigation", "Navigasi ruang kerja")}>
        {["clinical", "management"].map((group, i) => {
          const links = nav
            .slice(i ? 5 : 0, i ? 7 : 5)
            .filter((n) => canVisit(role, n[0]));
          return (
            links.length > 0 && (
              <div key={group}>
                <p>
                  {i
                    ? t("Management", "Pengurusan")
                    : t("Clinical workspace", "Ruang klinikal")}
                </p>
                {links.map(navItem)}
              </div>
            )
          );
        })}
      </nav>
      <div className="side-bottom">
        {navItem(nav[7])}
        <div className="identity">
          <span>
            {session.name
              .split(" ")
              .map((n) => n[0])
              .join("")}
          </span>
          <div>
            {session.name}
            <small>{roleLabel}</small>
          </div>
        </div>
      </div>
    </>
  );
  const denied = !canVisit(role, key),
    missing =
      (!current && key !== "forbidden") ||
      !!extra ||
      (!!id && !["patients", "alerts"].includes(key));
  return (
    <div className="frame">
      <a href="#content" className="skip">
        {t("Skip to content", "Langkau ke kandungan")}
      </a>
      <aside className="sidebar">{sidebar}</aside>
      <dialog ref={dialog} className="mobile-menu">
        <button
          aria-label={t("Close navigation", "Tutup navigasi")}
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        {sidebar}
      </dialog>
      <div className="work">
        <header className="top">
          <button
            className="mobile-trigger"
            aria-label={t("Open navigation", "Buka navigasi")}
            onClick={() => dialog.current?.showModal()}
          >
            <Menu size={22} />
          </button>
          <div className="crumb">
            <PanelLeft size={16} />
            {t("Workspace", "Ruang kerja")}
            <ChevronRight size={14} />
            <b>{current ? t(current[1], current[2]) : "—"}</b>
          </div>
          <WorkspaceSearch
            pages={nav
              .filter((n) => canVisit(role, n[0]))
              .map((n) => ({ href: "/" + n[0], label: t(n[1], n[2]) }))}
          />
          <div className="top-service">
            <span className={"status-dot " + (w.degraded ? "down" : "")} />
            {w.degraded
              ? t("Degraded", "Terganggu")
              : t("Demo service", "Perkhidmatan demo")}
            <span>·</span>
            <time dateTime={w.lastSuccess ?? undefined}>
              {myTime(w.lastSuccess, w.lang)} MYT
            </time>
          </div>
          <Demo />
          {language}
        </header>
        <main id="content" tabIndex={-1} key={pathname} className="workspace">
          {w.degraded && (
            <div role="alert" className="warning">
              {t("Refresh failed.", "Muat semula gagal.")}{" "}
              {w.lastSuccess
                ? t(
                    "Showing last confirmed data.",
                    "Data terakhir yang disahkan dipaparkan.",
                  )
                : t("No data confirmed yet.", "Tiada data disahkan lagi.")}{" "}
              <button onClick={w.refresh}>{t("Retry", "Cuba lagi")}</button>
            </div>
          )}
          {missing || denied ? (
            <section>
              <h1>
                {missing
                  ? t("Page unavailable", "Halaman tidak tersedia")
                  : t("Access restricted", "Akses terhad")}
              </h1>
              <Link href={homeFor(role)}>
                {t("Return to workspace", "Kembali ke ruang kerja")}
              </Link>
            </section>
          ) : !w.lastSuccess && key !== "settings" ? (
            <p role="status">
              {w.degraded
                ? t("Data unavailable", "Data tidak tersedia")
                : t("Loading workspace…", "Memuatkan ruang kerja…")}
            </p>
          ) : key === "settings" ? (
            <section className="settings">
              <h1>{t("Settings", "Tetapan")}</h1>
              <div className="panel">
                <h2>{t("Demo session", "Sesi demo")}</h2>
                <p>
                  {session.name} · {roleLabel}
                </p>
                <label>
                  {t("Service scenario", "Senario perkhidmatan")}
                  <select
                    defaultValue={getScenario()}
                    onChange={(e) => {
                      setScenario(e.target.value as Scenario);
                      void w.refresh();
                    }}
                  >
                    {[
                      ["normal", "Available", "Tersedia"],
                      ["offline", "Offline", "Luar talian"],
                      [
                        "unavailable",
                        "Service unavailable",
                        "Perkhidmatan tidak tersedia",
                      ],
                      [
                        "conflict",
                        "Next write conflict",
                        "Konflik penulisan berikut",
                      ],
                    ].map(([v, en, ms]) => (
                      <option value={v} key={v}>
                        {t(en, ms)}
                      </option>
                    ))}
                  </select>
                </label>
                <p>
                  {t(
                    "Ending this session resets all demo records.",
                    "Menamatkan sesi ini akan menetapkan semula semua rekod demo.",
                  )}
                </p>
                <button className="btn" onClick={w.expire}>
                  {t("Expire demo session", "Tamatkan sesi demo")}
                </button>{" "}
                <button
                  className="btn"
                  onClick={() => {
                    w.leave();
                    router.replace("/login");
                  }}
                >
                  <LogOut size={16} />
                  {t("Sign out", "Log keluar")}
                </button>
              </div>
            </section>
          ) : key === "ward" ? (
            <Ward />
          ) : key === "patients" ? (
            <Patients id={id} />
          ) : key === "alerts" ? (
            <Alerts id={id} />
          ) : (
            <Operations page={key} />
          )}
        </main>
        <footer>
          <span className={"status-dot " + (w.degraded ? "down" : "")} />
          {w.degraded
            ? t("Service degraded", "Perkhidmatan terganggu")
            : t("Synthetic service", "Perkhidmatan sintetik")}
          <span>·</span>
          {t("Last refresh", "Kemas kini terakhir")}{" "}
          {myTime(w.lastSuccess, w.lang)} MYT{" "}
          <button
            onClick={w.refresh}
            disabled={w.loading}
            aria-label={t("Refresh data", "Muat semula data")}
          >
            <RefreshCw size={14} />
          </button>
        </footer>
      </div>
    </div>
  );
}
