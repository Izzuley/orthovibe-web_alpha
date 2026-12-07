"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowRight,
  Bell,
  CornerDownLeft,
  FolderOpen,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { fixtureText, listAlerts, listEpisodes } from "@/features/clinical";
import { sources, stateLabels } from "@/features/alerts/labels";
import { canVisit } from "@/lib/runtime";
import { useWorkspace } from "@/lib/workspace";

type Destination = {
  href: string;
  label: string;
  detail: string;
  kind: "page" | "patient" | "alert";
};
type PageOption = { href: string; label: string };

function Results({ pages, close }: { pages: PageOption[]; close: () => void }) {
  const { role, t, lang, lastSuccess, degraded } = useWorkspace();
  const [query, setQuery] = useState("");
  const body = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const term = query.trim().toLocaleLowerCase();
  const kinds = {
    page: t("Pages", "Halaman"),
    patient: t("Patients", "Pesakit"),
    alert: t("Alerts", "Amaran"),
  };
  const icons = { page: FolderOpen, patient: UserRound, alert: Bell };
  const results: Destination[] = pages.map((page) => ({
    ...page,
    kind: "page",
    detail: "",
  }));
  if (term && lastSuccess && !degraded && canVisit(role, "patients")) {
    const episodes = listEpisodes();
    const patients = new Map(episodes.map((e) => [e.id, e]));
    for (const e of episodes)
      results.push({
        kind: "patient",
        href: "/patients/" + e.id,
        label: fixtureText(e.displayLabel, lang),
        detail: e.studyId,
      });
    for (const a of listAlerts()) {
      const e = patients.get(a.episodeId);
      if (e)
        results.push({
          kind: "alert",
          href: "/alerts/" + a.id,
          label: t(a.triggerSummary ?? "Alert", a.triggerSummaryMs ?? "Amaran"),
          detail: [
            e.studyId,
            fixtureText(e.displayLabel, lang),
            a.id,
            t(...sources[a.layer]),
            t(...stateLabels[a.state]),
          ].join(" · "),
        });
    }
  }
  const matching = results.filter((r) =>
    [r.label, r.detail].join(" ").toLocaleLowerCase().includes(term),
  );
  return (
    <Dialog.Content
      className="finder"
      onOpenAutoFocus={(e) => {
        e.preventDefault();
        input.current?.focus();
      }}
    >
      <div className="finder-heading">
        <Dialog.Title>
          {t("Find in workspace", "Cari dalam ruang kerja")}
        </Dialog.Title>
        <Dialog.Close
          className="review-icon"
          aria-label={t("Close search", "Tutup carian")}
        >
          <X size={18} />
        </Dialog.Close>
      </div>
      <Dialog.Description className="sr-only">
        {t(
          "Search authorized pages and records. Use the arrow keys or Tab to navigate results.",
          "Cari halaman dan rekod yang dibenarkan. Gunakan kekunci anak panah atau Tab untuk memilih hasil.",
        )}
      </Dialog.Description>
      <div className="finder-field">
        <Search size={20} />
        <input
          ref={input}
          aria-label={t("Search workspace", "Cari ruang kerja")}
          placeholder={
            canVisit(role, "patients")
              ? t(
                  "Patient, study ID, alert or page…",
                  "Pesakit, ID kajian, amaran atau halaman…",
                )
              : t("Search pages…", "Cari halaman…")
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            const first = body.current?.querySelector<HTMLAnchorElement>("a");
            if (!first) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              first.focus();
            }
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              first.click();
            }
          }}
        />
      </div>
      <div
        className="finder-results"
        ref={body}
        onKeyDown={(e) => {
          if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
          const links = Array.from(e.currentTarget.querySelectorAll("a"));
          const i = links.indexOf(document.activeElement as HTMLAnchorElement);
          e.preventDefault();
          if (e.key === "ArrowUp" && i <= 0) input.current?.focus();
          else
            links[
              Math.min(links.length - 1, i + (e.key === "ArrowDown" ? 1 : -1))
            ]?.focus();
        }}
      >
        {degraded && (
          <p className="finder-empty" role="status">
            {t(
              "Service degraded. Page navigation is available.",
              "Perkhidmatan terganggu. Navigasi halaman tersedia.",
            )}
          </p>
        )}
        {(["patient", "alert", "page"] as const).map((kind) => {
          const group = matching.filter((r) => r.kind === kind),
            Icon = icons[kind];
          if (!group.length) return null;
          return (
            <section key={kind}>
              <h3>
                {kinds[kind]} <span>{group.length}</span>
              </h3>
              {group.map((r) => (
                <Link key={r.href} href={r.href} onClick={close}>
                  <span className="finder-glyph">
                    <Icon size={17} />
                  </span>
                  <span>
                    <strong>{r.label}</strong>
                    {r.detail && <small>{r.detail}</small>}
                  </span>
                  <ArrowRight size={15} />
                </Link>
              ))}
            </section>
          );
        })}
        {!matching.length && (
          <p className="finder-empty" role="status">
            {t(
              "No matches. Try a different search.",
              "Tiada padanan. Cuba carian lain.",
            )}
          </p>
        )}
      </div>
      <div className="finder-foot">
        <CornerDownLeft size={14} />{" "}
        {t("Open first result", "Buka hasil pertama")}{" "}
        <span>Esc · {t("Close", "Tutup")}</span>
      </div>
    </Dialog.Content>
  );
}

export default function WorkspaceSearch({ pages }: { pages: PageOption[] }) {
  const { t } = useWorkspace(),
    [open, setOpen] = useState(false);
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== "k" ||
        event.repeat
      )
        return;
      if (
        document.querySelector(
          'dialog[open], [role="dialog"][data-state="open"]',
        ) &&
        !open
      )
        return;
      event.preventDefault();
      setOpen(!open);
    };
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [open]);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        className="finder-trigger"
        aria-label={t("Find in workspace", "Cari dalam ruang kerja")}
        aria-keyshortcuts="Control+K Meta+K"
      >
        <Search size={16} />
        <span>{t("Quick find", "Carian pantas")}</span>
        <kbd>⌘/Ctrl K</kbd>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="review-overlay" />
        <Results pages={pages} close={() => setOpen(false)} />
      </Dialog.Portal>
    </Dialog.Root>
  );
}
