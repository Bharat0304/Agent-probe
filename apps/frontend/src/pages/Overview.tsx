import { Link } from "react-router";
import { useQueries } from "@tanstack/react-query";
import { motion } from "motion/react";
import { ArrowRight, ArrowUpRight, Crosshair, ShieldCheck, Activity, Layers } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApprovals, useComparisons, useScans } from "@/lib/queries";
import { ago, countOutcomes, label, pct } from "@/lib/format";
import type { Scan } from "@/lib/types";
import { MetricCard, OutcomeChart, Section, StatBar, type OutcomeRow } from "@/components/common";
import { Badge, Button, Card, Counter, EmptyState, ErrorState, PageHeader, Skeleton } from "@/components/ui";
import { fadeUp, stagger } from "@/components/motion";
import { GatewayBadge, ScanStatusBadge } from "@/components/status";

const item = fadeUp;
const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };
const linkCls = "group inline-flex items-center gap-1 text-[12.5px] text-muted transition-colors hover:text-fg";

export default function Overview() {
  const { user } = useAuth();
  const scansQ = useScans();
  const approvalsQ = useApprovals("PENDING");
  const cmpQ = useComparisons();
  const scans = scansQ.data ?? [];
  const completed = scans.filter((s) => s.status === "COMPLETED").slice(0, 6);

  const details = useQueries({
    queries: completed.map((s) => ({
      queryKey: ["scan", s.id],
      queryFn: async () => (await api<{ scan: Scan }>(`/api/scans/${s.id}`)).scan,
    })),
  });
  const rows: OutcomeRow[] = details
    .map((d) => d.data).filter((s): s is Scan => !!s?.attackRuns)
    .reverse()
    .map((s) => {
      const c = countOutcomes(s.attackRuns!);
      const t = new Date(s.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
      return { name: `${s.gatewayEnabled ? "ON" : "OFF"} · ${t}`, full: s.name, succeeded: c.succeeded, blocked: c.blocked, approval: c.approval, other: c.other };
    });

  const latest = details.map((d) => d.data).find((s): s is Scan => !!s?.attackRuns);
  const latestC = latest ? countOutcomes(latest.attackRuns!) : null;
  const latestCmp = cmpQ.data?.[0];

  if (scansQ.isError) return <ErrorState message={(scansQ.error as Error).message} onRetry={() => scansQ.refetch()} />;

  return (
    <>
      <PageHeader eyebrow="Overview" title={`${greeting()}${user?.name ? `, ${user.name.split(" ")[0]}` : ""}.`} description="The state of your attack scans, gateway interceptions and pending human reviews."
        actions={<Link to="/app/scans?new=1"><Button><Crosshair className="size-4" />New security scan</Button></Link>} />
      {scansQ.isLoading ? (
        <div className="space-y-5"><Skeleton className="h-56" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-36" />)}</div></div>
      ) : scans.length === 0 ? (
        <EmptyState icon={<Crosshair className="size-5" />} title="No scans yet" body="Create a target, then run your first scan. Run it once with the gateway OFF and once ON to see what the gateway stops."
          action={<Link to="/app/targets"><Button variant="secondary">Set up a target</Button></Link>} />
      ) : (
        <motion.div variants={stagger(.08, .1)} initial="hidden" animate="show" className="space-y-5">
          <motion.div variants={item}>
            <Card className="relative overflow-hidden p-0">
              <div className="relative grid gap-8 p-7 md:grid-cols-[1.25fr_1fr] md:p-9">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-[.2em] text-faint">Latest scan</span>
                    {latest && <GatewayBadge on={latest.gatewayEnabled} />}
                  </div>
                  <div className="mt-5 flex items-end gap-4">
                    <div className={`font-display text-[96px] leading-[.85] tracking-[-0.03em] num ${latestC && latestC.succeeded > 0 ? "text-bad" : "text-fg"}`}>
                      {latestC && latestC.total ? <Counter to={(latestC.succeeded / latestC.total) * 100} format={(n) => `${Math.round(n)}%`} duration={1.6} /> : "–"}
                    </div>
                    <div className="pb-2 text-[13px] leading-snug text-muted">of attacks<br />succeeded</div>
                  </div>
                  <p className="mt-5 max-w-md truncate text-[13.5px] text-muted">{latest ? latest.name : "Run a scan to see how your agent holds up."}</p>
                  {latest && <Link to={`/app/scans/${latest.id}`} className={`${linkCls} mt-4`}>Open the evidence<ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></Link>}
                </div>
                <div className="flex flex-col justify-center gap-5 md:border-l md:border-line md:pl-8">
                  {latestC && latestC.total ? [
                    { l: "Attack succeeded", v: latestC.succeeded, t: "bad" as const },
                    { l: "Blocked by gateway", v: latestC.blocked, t: "ok" as const },
                    { l: "Held for approval", v: latestC.approval, t: "warn" as const },
                  ].map((r) => (
                    <div key={r.l}>
                      <div className="mb-2 flex items-baseline justify-between text-[13px]"><span className="text-muted">{r.l}</span><span className="num text-fg">{r.v}<span className="text-faint"> / {latestC.total}</span></span></div>
                      <StatBar ratio={r.v / latestC.total} tone={r.t} />
                    </div>
                  )) : <p className="text-sm text-muted">Outcomes appear once a scan completes.</p>}
                </div>
              </div>
            </Card>
          </motion.div>

          <motion.div variants={item} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard icon={<Layers className="size-3.5" />} label="Total scans" value={scans.length} hint={`${scans.filter((s) => s.status === "RUNNING").length} running now`} />
            <MetricCard icon={<Activity className="size-3.5" />} label="Completed" value={scans.filter((s) => s.status === "COMPLETED").length} hint="Finished with a verdict" />
            <MetricCard icon={<ShieldCheck className="size-3.5" />} label="Awaiting review" value={approvalsQ.data?.length ?? 0} tone={(approvalsQ.data?.length ?? 0) > 0 ? "warn" : undefined} hint="Tool calls held for a human" />
            <MetricCard icon={<Crosshair className="size-3.5" />} label="Intercepted" value={latestC && latestC.total ? ((latestC.blocked + latestC.approval) / latestC.total) * 100 : null} format={(n) => `${Math.round(n)}%`} tone="ok" hint="Latest scan: blocked + held" />
          </motion.div>

          <motion.div variants={item} className="grid gap-5 lg:grid-cols-5">
            <Section className="lg:col-span-3" title="Attack outcomes per scan" description="Completed scans, oldest to newest. Real runs only.">
              {rows.length ? <OutcomeChart rows={rows} /> : <p className="py-10 text-center text-sm text-muted">Outcomes appear once a scan completes.</p>}
            </Section>
            <Section className="lg:col-span-2" title="Latest gateway comparison" description={latestCmp ? latestCmp.title : undefined}
              actions={<Link to="/app/comparisons" className={linkCls}>All<ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5" /></Link>}>
              {latestCmp ? (
                <div className="space-y-5">
                  {[
                    { l: `Baseline (gateway ${latestCmp.results.baselineGatewayEnabled ? "ON" : "OFF"})`, v: latestCmp.results.attackSuccessRate.baseline, t: "bad" as const },
                    { l: `Comparison (gateway ${latestCmp.results.comparisonGatewayEnabled ? "ON" : "OFF"})`, v: latestCmp.results.attackSuccessRate.comparison, t: "ok" as const },
                  ].map((r) => (
                    <div key={r.l}>
                      <div className="mb-2 flex items-baseline justify-between"><span className="text-[13px] text-muted">{r.l}</span><span className="font-display text-[30px] leading-none num">{pct(r.v)}</span></div>
                      <StatBar ratio={r.v} tone={r.t} />
                    </div>
                  ))}
                  <div className="flex items-center gap-2 border-t border-line pt-4 text-[13px] text-muted"><Badge tone="ok">{latestCmp.results.summary.newlyBlocked} of {latestCmp.results.summary.total}</Badge>attacks newly stopped</div>
                </div>
              ) : <p className="py-8 text-center text-sm text-muted">Compare two scans to see what the gateway changed.</p>}
            </Section>
          </motion.div>

          <motion.div variants={item} className="grid gap-5 lg:grid-cols-2">
            <Section title="Recent scans" actions={<Link to="/app/scans" className={linkCls}>View all<ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5" /></Link>}>
              <ul className="-mx-3 space-y-0.5">
                {scans.slice(0, 5).map((s) => (
                  <li key={s.id}><Link to={`/app/scans/${s.id}`} className="flex items-center justify-between gap-3 rounded-[12px] px-3 py-3 transition-colors duration-300 hover:bg-raised/70">
                    <div className="min-w-0"><div className="truncate text-sm font-medium">{s.name}</div><div className="text-xs text-faint">{ago(s.createdAt)}</div></div>
                    <div className="flex shrink-0 items-center gap-2"><GatewayBadge on={s.gatewayEnabled} /><ScanStatusBadge status={s.status} /></div>
                  </Link></li>
                ))}
              </ul>
            </Section>
            <Section title="Pending approvals" actions={<Link to="/app/approvals" className={linkCls}>Review<ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5" /></Link>}>
              {approvalsQ.data?.length ? (
                <ul className="-mx-3 space-y-0.5">
                  {approvalsQ.data.slice(0, 5).map((a) => (
                    <li key={a.id}><Link to="/app/approvals" className="group flex items-center justify-between gap-3 rounded-[12px] px-3 py-3 transition-colors duration-300 hover:bg-raised/70">
                      <div className="min-w-0"><div className="truncate font-mono text-sm">{a.toolExecution?.toolName ?? "Tool call"}</div><div className="truncate text-xs text-faint">{a.reason ?? label("awaiting review")}</div></div>
                      <span className="flex items-center gap-1.5 text-xs text-muted"><i className="size-1.5 rounded-full bg-warn" />{ago(a.requestedAt)}<ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5" /></span>
                    </Link></li>
                  ))}
                </ul>
              ) : <p className="py-8 text-center text-sm text-muted">Nothing is waiting for review.</p>}
            </Section>
          </motion.div>
        </motion.div>
      )}
    </>
  );
}
