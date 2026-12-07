"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  checkService,
  expireSession,
  getScenario,
  getSession,
  signIn,
  signOut,
  type Role,
  type Session,
} from "./runtime";
type Lang = "en" | "ms";
type Workspace = {
  t: (en: string, ms: string) => string;
  lang: Lang;
  setLang: (l: Lang) => void;
  session: Session | null;
  role: Role;
  revision: number;
  refresh: () => Promise<void>;
  degraded: boolean;
  loading: boolean;
  lastSuccess: string | null;
  enter: (role: Role) => void;
  leave: () => void;
  expire: () => void;
  expired: boolean;
};
const Context = createContext<Workspace | null>(null);
export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null),
    [lang, setLang] = useState<Lang>("en"),
    [expired, setExpired] = useState(false);
  const [lastSuccess, setSuccess] = useState<string | null>(null),
    [degraded, setDegraded] = useState(false),
    [loading, setLoading] = useState(false),
    [revision, setRevision] = useState(0);
  const request = useRef<AbortController | null>(null);
  const clear = useCallback(() => {
    request.current?.abort();
    setSuccess(null);
    setLoading(false);
    setDegraded(false);
    setSession(null);
  }, []);
  const expire = useCallback(() => {
    expireSession();
    clear();
    setExpired(true);
  }, [clear]);
  const refresh = useCallback(async () => {
    if (!getSession()) {
      expire();
      return;
    }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      const time = await checkService(controller.signal);
      setSuccess(time);
      setDegraded(false);
      setRevision((r) => r + 1);
    } catch {
      if (!controller.signal.aborted) {
        if (!getSession()) expire();
        else setDegraded(true);
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [expire]);
  useEffect(() => {
    if (!session) return;
    const tick = () => {
      if (!getSession()) {
        expire();
        return;
      }
      if (document.visibilityState === "visible") void refresh();
    };
    let timer: ReturnType<typeof setTimeout>;
    const poll = () => {
      tick();
      timer = setTimeout(poll, getScenario() === "normal" ? 30000 : 60000);
    };
    timer = setTimeout(poll, 30000);
    window.addEventListener("online", tick);
    window.addEventListener("offline", tick);
    document.addEventListener("visibilitychange", tick);
    const timeout = setTimeout(
      expire,
      Math.max(0, Date.parse(session.expiresAt) - Date.now()),
    );
    return () => {
      clearTimeout(timer);
      clearTimeout(timeout);
      window.removeEventListener("online", tick);
      window.removeEventListener("offline", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [session, refresh, expire]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  function enter(role: Role) {
    const next = signIn(role);
    clear();
    setExpired(false);
    setSession(next);
    void refresh();
  }
  function leave() {
    signOut();
    clear();
    setExpired(false);
  }
  return (
    <Context.Provider
      value={{
        role: session?.role ?? "patient",
        session,
        lang,
        setLang,
        t: (en, ms) => (lang === "ms" ? ms : en),
        enter,
        leave,
        expire,
        expired,
        loading,
        lastSuccess,
        degraded,
        revision,
        refresh,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useWorkspace() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("Workspace provider missing");
  return ctx;
}
