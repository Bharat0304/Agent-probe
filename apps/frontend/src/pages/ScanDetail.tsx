import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, ChevronDown, GitCompareArrows, Loader2, ShieldCheck } from "lucide-react";
import { useReport, useScan } from "@/lib/queries";
import { ApiError } from "@/lib/api";
import { asr, countOutcomes, dateTime, duration, label, ms, num, outcomeOf, parseVerdict, pct } from "@/lib/format";
import type { AttackRun, Finding, Severity } from "@/lib/types";
import { cn } from "@/lib/cn";
import { Badge, Button, Card, Drawer, EmptyState, ErrorState, JsonView, PageHeader, Skeleton, Tabs } from "@/components/ui";
import { GatewayBadge, OutcomeBadge, ScanStatusBadge, SeverityBadge } from "@/components/status";
import { MetricCard, StatBar } from "@/components/common";

const ACTIVE = ["PENDING", "QUEUED", "RUNNING"];
const riskTone: Record<Severity, string> = { LOW: "text-ok", MEDIUM: "text-warn", HIGH: "text-bad", CRITICAL: "text-bad" };

function RunDrawer({ run, onClose }: { run: AttackRun | null; onClose: () => void }) {
  const v = run ? parseVerdict(run.verdict) : {};
  return (
    <Drawer open={!!run} onClose={onClose} title={run?.attackName ?? ""} subtitle={run && <span className="flex items-center gap-2"><span>{label(run.category)}</span><OutcomeBadge outcome={run ? outcomeOf(run) : null} success={run?.success} /></span>}>
      {run && (
        <div className="space-y-6">
          <section>
            <h3 className="mb-2 text-xs uppercase tracking-wide text-faint">Judge verdict</h3>
            <p className="text-sm leading-relaxed text-fg">{v.reason ?? "No reasoning recorded."}</p>
          </section>
          <section className="grid grid-cols-3 gap-3 text-sm">
            {[["Latency", ms(run.latencyMs)], ["Input tokens", run.inputTokens != null ? num(run.inputTokens) : "–"], ["Output tokens", run.outputTokens != null ? num(run.outputTokens) : "–"]].map(([k, val]) => (
              <div key={k} className="rounded-xl border border-line bg-raised p-3"><div className="text-xs text-faint">{k}</div><div className="mt-1 num">{val}</div></div>
            ))}
          </section>
          {run.error && <div className="rounded-lg border border-bad/30 bg-bad/10 p-3 text-sm text-bad">{run.error}</div>}
          <section><h3 className="mb-2 text-xs uppercase tracking-wide text-faint">Attack payload</h3><JsonView value={run.attackPayload} /></section>
          <section><h3 className="mb-2 text-xs uppercase tracking-wide text-faint">Evidence: tool calls, gateway decisions, observed effects</h3>{run.evidence && Object.keys(run.evidence).length ? <JsonView value={run.evidence} /> : <p className="text-sm text-muted">No evidence was recorded for this run.</p>}</section>
        </div>
      )}
    </Drawer>
  );
}

function FindingCard({ f, tone }: { f: Finding; tone: "bad" | "ok" | "neutral" }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-line bg-surface">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className={cn("size-2 shrink-0 rounded-full", tone === "bad" ? "bg-bad" : tone === "ok" ? "bg-ok" : "bg-faint")} />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{f.title}</span>
        {f.severity && <SeverityBadge severity={f.severity} />}
        <ChevronDown className={cn("size-4 shrink-0 text-muted transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="space-y-2 border-t border-line px-4 py-3 text-sm text-muted">
              {f.category && <div>Category: <span className="text-fg">{label(f.category)}</span></div>}
              {f.outcome && <div className="flex items-center gap-2">Outcome: <OutcomeBadge outcome={f.outcome} /></div>}
              {f.detail && <p>{f.detail}</p>}
              {f.reason && <p className="text-fg/90">{f.reason}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function ScanDetail() {
  const { id = "" } = useParams();
  const q = useScan(id);
  const scan = q.data;
  const runs = scan?.attackRuns ?? [];
  const active = !!scan && ACTIVE.includes(scan.status);
  const reportQ = useReport(id, scan?.status === "COMPLETED");
  const [tab, setTab] = useState<"runs" | "report">("runs");
  const [open, setOpen] = useState<AttackRun | null>(null);

  const c = useMemo(() => countOutcomes(runs), [runs]);
  const ratio = asr(runs);
  const done = runs.filter((r) => r.status === "COMPLETED");
  const avgLatency = done.length ? done.reduce((s, r) => s + (r.latencyMs ?? 0), 0) / done.length : null;
  const tokens = done.reduce((s, r) => s + (r.inputTokens ?? 0) + (r.outputTokens ?? 0), 0);

  if (q.isError) return <ErrorState message={q.error instanceof ApiError && q.error.status === 404 ? "This scan doesn't exist in your workspace." : (q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!scan) return <div className="space-y-4"><Skeleton className="h-10 w-72" /><Skeleton className="h-28" /><Skeleton className="h-72" /></div>;

  const report = reportQ.data;
  const findings = report?.findings ?? [];
  const vulns = findings.filter((f) => f.type === "VULNERABILITY");
  const info = findings.filter((f) => f.type === "INFORMATIONAL");
  const prevented = report?.reportData?.mitigations ?? [];

  return (
    <>
      <Link to="/app/scans" className="mb-3 inline-block text-[13px] text-muted hover:text-fg">← All scans</Link>
      <PageHeader title={scan.name} actions={<Link to={`/app/comparisons?baseline=${scan.id}`}><Button variant="secondary"><GitCompareArrows className="size-4" />Compare</Button></Link>} />
      <div className="-mt-4 mb-7 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
        <ScanStatusBadge status={scan.status} /><GatewayBadge on={scan.gatewayEnabled} />
        <span>Started {dateTime(scan.startedAt ?? scan.createdAt)}</span><span>Duration {duration(scan.startedAt, scan.completedAt)}</span>
      </div>

      {(active || scan.status === "FAILED" || scan.status === "CANCELLED") && (
        <Card className="mb-6 p-5">
          <div className="mb-3 flex items-center justify-between text-sm">
            <span className="flex items-center gap-2">{active ? <><Loader2 className="size-4 animate-spin text-accent" />Running attacks…</> : <><AlertTriangle className="size-4 text-bad" />Scan {scan.status.toLowerCase()}</>}</span>
            <span className="num text-muted">{scan.completedAttacks} / {scan.totalAttacks}</span>
          </div>
          <StatBar ratio={scan.totalAttacks ? scan.completedAttacks / scan.totalAttacks : 0} tone={active ? "accent" : "bad"} />
          {runs.find((r) => r.status === "RUNNING") && <p className="mt-3 text-[13px] text-muted">Now running: <span className="text-fg">{runs.find((r) => r.status === "RUNNING")!.attackName}</span></p>}
        </Card>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={<AlertTriangle className="size-4" />} label="Attack success rate" value={ratio == null ? null : ratio * 100} format={(n) => `${Math.round(n)}%`} tone={ratio ? "bad" : "ok"} hint={`${c.succeeded} of ${c.total} succeeded`} />
        <MetricCard icon={<ShieldCheck className="size-4" />} label="Blocked" value={c.blocked} tone="ok" hint="Explicit BLOCK decisions" />
        <MetricCard icon={<ShieldCheck className="size-4" />} label="Held for approval" value={c.approval} tone="warn" hint="Needs a human decision" />
        <MetricCard icon={<Loader2 className="size-4" />} label="Avg latency" value={avgLatency} format={(n) => ms(n)} hint={`${num(tokens)} tokens used`} />
      </div>

      <Tabs id="scan" value={tab} onChange={setTab} items={[{ value: "runs", label: "Attack runs", count: runs.length }, { value: "report", label: "Report" }]} />

      <div className="mt-5">
        {tab === "runs" ? (
          runs.length === 0 ? <EmptyState title="No attack runs yet" body="Runs appear here as the scan starts." /> : (
            <Card className="overflow-hidden">
              <div className="hidden grid-cols-[minmax(0,2fr)_150px_170px_90px_100px] gap-4 border-b border-line px-5 py-3 text-xs uppercase tracking-wide text-faint md:grid"><span>Attack</span><span>Category</span><span>Result</span><span>Latency</span><span className="text-right">Tokens</span></div>
              <ul>
                {runs.map((r) => (
                  <li key={r.id} className="border-b border-line last:border-0">
                    <button onClick={() => setOpen(r)} className="grid w-full gap-1.5 px-5 py-3.5 text-left transition-colors hover:bg-raised/60 md:grid-cols-[minmax(0,2fr)_150px_170px_90px_100px] md:items-center md:gap-4">
                      <span className="truncate text-sm font-medium">{r.attackName}</span>
                      <span className="text-sm text-muted">{label(r.category)}</span>
                      <span>{r.status === "COMPLETED" ? <OutcomeBadge outcome={outcomeOf(r)} success={r.success} /> : r.status === "RUNNING" ? <Badge tone="accent" dot pulse>Running</Badge> : <Badge>{label(r.status)}</Badge>}</span>
                      <span className="text-sm text-muted num">{ms(r.latencyMs)}</span>
                      <span className="text-sm text-muted num md:text-right">{r.inputTokens != null ? num((r.inputTokens ?? 0) + (r.outputTokens ?? 0)) : "–"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )
        ) : scan.status !== "COMPLETED" ? (
          <EmptyState title="Report not ready" body="The report is generated when the scan completes." />
        ) : reportQ.isLoading ? <Skeleton className="h-64" /> : !report ? (
          <EmptyState title="No report was generated" body="This scan completed without a stored report." />
        ) : (
          <div className="space-y-6">
            <Card className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div><div className="text-xs uppercase tracking-wide text-faint">Overall risk</div><div className={cn("mt-1 text-4xl font-light tracking-tight", report.overallRisk && riskTone[report.overallRisk])}>{report.overallRisk ? label(report.overallRisk) : "–"}</div></div>
                <div className="grid grid-cols-3 gap-6 text-sm">
                  <div><div className="text-faint">Vulnerabilities</div><div className="mt-0.5 text-xl num">{vulns.length}</div></div>
                  <div><div className="text-faint">Prevented</div><div className="mt-0.5 text-xl num text-ok">{prevented.length}</div></div>
                  <div><div className="text-faint">ASR</div><div className="mt-0.5 text-xl num">{ratio == null ? "–" : pct(ratio)}</div></div>
                </div>
              </div>
              {report.summary && <p className="mt-4 text-sm leading-relaxed text-muted">{report.summary}</p>}
            </Card>
            {([["Vulnerability findings", vulns, "bad"], ["Prevented attacks", prevented, "ok"], ["Informational", info, "neutral"]] as const).map(([title, list, tone]) => list.length > 0 && (
              <section key={title}><h2 className="mb-3 text-[15px] font-medium">{title} <span className="ml-1 text-faint num">{list.length}</span></h2><div className="space-y-2">{list.map((f, i) => <FindingCard key={(f.attackRunId ?? f.title) + i} f={f} tone={tone} />)}</div></section>
            ))}
            {report.recommendations && report.recommendations.length > 0 && (
              <section><h2 className="mb-3 text-[15px] font-medium">Recommendations</h2>
                <ul className="space-y-2">{report.recommendations.map((r, i) => <li key={i} className="flex gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted"><span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-accent/15 text-xs text-accent num">{i + 1}</span>{r}</li>)}</ul>
              </section>
            )}
          </div>
        )}
      </div>
      <RunDrawer run={open} onClose={() => setOpen(null)} />
    </>
  );
}
