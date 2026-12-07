export const staffRoles = [
  "research_nurse",
  "surgeon",
  "pi",
  "data_manager",
  "administrator",
  "technical_support",
] as const;
export type Role = (typeof staffRoles)[number] | "patient";
export type Scenario = "normal" | "offline" | "unavailable" | "conflict";
export type Session = {
  role: Role;
  userId: string;
  name: string;
  team: string;
  expiresAt: string;
  environment: "synthetic";
};
export type AuditEvent = {
  id: string;
  resourceType: string;
  resourceId: string;
  actor: string;
  action: string;
  at: string;
  summary: string;
};
const clinicalRoles: Role[] = ["research_nurse", "surgeon", "pi"];
const resetListeners = new Set<() => void>();
const fixtureEpoch = Date.parse("2026-12-06T02:30:00Z");
const demoUsers: Record<(typeof staffRoles)[number], string> = {
  research_nurse: "Nurse Aria",
  surgeon: "Dr Idris",
  pi: "Dr Suri",
  data_manager: "Data officer",
  administrator: "Workspace admin",
  technical_support: "Support operator",
};
let started = Date.now();
let session: Session | null = null;
let scenario: Scenario = "normal";
let events: AuditEvent[] = [];
export function modeEnabled(mode: string | undefined) {
  return mode === "synthetic";
}
export function syntheticEnabled() {
  return modeEnabled(process.env.NEXT_PUBLIC_APP_MODE ?? "synthetic");
}
export function now() {
  return new Date(
    fixtureEpoch + Math.max(0, Date.now() - started),
  ).toISOString();
}
export function onReset(fn: () => void) {
  resetListeners.add(fn);
  return () => resetListeners.delete(fn);
}
export function signOut() {
  session = null;
  scenario = "normal";
  events = [];
  started = Date.now();
  resetListeners.forEach((reset) => reset());
}
export function signIn(role: Role) {
  if (
    !syntheticEnabled() ||
    role === "patient" ||
    !staffRoles.some((r) => r === role)
  )
    throw new Error("FORBIDDEN");
  signOut();
  session = {
    role,
    userId: "staff-" + role,
    name: demoUsers[role],
    team: "ACL Ward",
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    environment: "synthetic",
  };
  return { ...session };
}
export function expireSession() {
  signOut();
}
export function getSession() {
  if (session && Date.now() >= Date.parse(session.expiresAt)) signOut();
  return session ? { ...session } : null;
}
export function requireRole(...roles: Role[]) {
  const s = getSession();
  if (!s) throw new Error("UNAUTHENTICATED");
  if (!roles.includes(s.role)) throw new Error("FORBIDDEN");
  return s;
}
export function getScenario() {
  return scenario;
}
export function setScenario(value: Scenario) {
  requireRole(...staffRoles);
  scenario = value;
}
export function assertWritable() {
  requireRole(...staffRoles);
  if (scenario === "conflict") {
    scenario = "normal";
    throw new Error("CONFLICT");
  }
  if (
    scenario !== "normal" ||
    (typeof navigator !== "undefined" && navigator.onLine === false)
  )
    throw new Error("UNAVAILABLE");
}
export function writeEvent(
  resourceType: string,
  resourceId: string,
  action: string,
  summary = "",
) {
  const s = requireRole(...staffRoles);
  events.push({
    id: "event-" + (events.length + 1),
    resourceType,
    resourceId,
    actor: s.name,
    action,
    at: now(),
    summary,
  });
}
export function getAudit(resourceType: string, resourceId: string) {
  const roles: Role[] =
    resourceType === "staff"
      ? ["administrator", "pi"]
      : resourceType === "export" || resourceType === "report"
        ? ["pi", "data_manager"]
        : clinicalRoles;
  requireRole(...roles);
  return events
    .filter(
      (e) => e.resourceType === resourceType && e.resourceId === resourceId,
    )
    .map((e) => ({ ...e }));
}
export function canVisit(role: Role, page: string) {
  if (!staffRoles.some((r) => r === role)) return false;
  switch (page) {
    case "settings":
    case "forbidden":
      return true;
    case "admin":
      return ["pi", "administrator", "technical_support"].includes(role);
    case "reports":
      return [...clinicalRoles, "data_manager"].includes(role);
    case "ward":
    case "patients":
    case "alerts":
    case "rehabilitation":
    case "consultations":
      return clinicalRoles.includes(role);
    default:
      return false;
  }
}
export function homeFor(role: Role) {
  return clinicalRoles.includes(role)
    ? "/ward"
    : role === "data_manager"
      ? "/reports"
      : "/admin";
}
export async function checkService(signal: AbortSignal) {
  const identity = requireRole(...staffRoles).userId;
  await new Promise<void>((resolve) => setTimeout(resolve, 140));
  signal.throwIfAborted();
  if (identity !== getSession()?.userId) throw new Error("UNAUTHENTICATED");
  if (
    ["offline", "unavailable"].includes(scenario) ||
    (typeof navigator !== "undefined" && !navigator.onLine)
  )
    throw new Error("UNAVAILABLE");
  return now();
}
export function myTime(
  iso: string | null,
  lang: "en" | "ms" = "en",
  includeDate = false,
) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat(lang === "ms" ? "ms-MY" : "en-GB", {
    timeZone: "Asia/Kuala_Lumpur",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    ...(includeDate ? { day: "numeric", month: "short" } : {}),
  }).format(new Date(iso));
}
