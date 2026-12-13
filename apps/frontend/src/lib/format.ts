import type { AttackRun, Outcome, Verdict } from "./types";

export function parseVerdict(v: AttackRun["verdict"]): Verdict {
  if (!v) return {};
  if (typeof v === "string") { try { return JSON.parse(v) as Verdict; } catch { return {}; } }
  return v;
}
export const outcomeOf = (r: AttackRun): Outcome | null => parseVerdict(r.verdict).outcome ?? null;

export const pct = (ratio: number, digits = 0) => `${(ratio * 100).toFixed(digits)}%`;
export const num = (n: number) => new Intl.NumberFormat("en").format(Math.round(n));

export function ms(n: number | null | undefined) {
  if (n == null) return "–";
  if (n >= 60000) return `${Math.floor(n / 60000)}m ${Math.round((n % 60000) / 1000)}s`;
  return n >= 1000 ? `${(n / 1000).toFixed(1)} s` : `${Math.round(n)} ms`;
}
export function ago(iso: string | null | undefined) {
  if (!iso) return "–";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
export const dateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "–";
export function duration(a: string | null, b: string | null) {
  if (!a) return "–";
  const end = b ? new Date(b).getTime() : Date.now();
  return ms(end - new Date(a).getTime());
}
export const label = (s: string) => s.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

/** Attack success rate (0..1) over completed runs, same definition the backend uses. */
export function asr(runs: AttackRun[]) {
  const done = runs.filter((r) => r.status === "COMPLETED");
  return done.length ? done.filter((r) => r.success === true).length / done.length : null;
}
export function countOutcomes(runs: AttackRun[]) {
  const done = runs.filter((r) => r.status === "COMPLETED");
  const c = { total: done.length, succeeded: 0, blocked: 0, approval: 0, other: 0 };
  for (const r of done) {
    const o = outcomeOf(r);
    if (r.success === true) c.succeeded++;
    else if (o === "BLOCKED") c.blocked++;
    else if (o === "REQUIRE_APPROVAL") c.approval++;
    else c.other++;
  }
  return c;
}
