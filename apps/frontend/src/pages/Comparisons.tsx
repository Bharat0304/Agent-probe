import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { motion } from "motion/react";
import { ArrowRight, GitCompareArrows, ShieldCheck } from "lucide-react";
import { useCompare, useComparisons, useScans } from "@/lib/queries";
import { ApiError } from "@/lib/api";
import { ago, pct } from "@/lib/format";
import type { Comparison, RunSummary } from "@/lib/types";
import { cn } from "@/lib/cn";
import { Badge, Button, Card, Counter, EmptyState, ErrorState, PageHeader, Select, Skeleton } from "@/components/ui";
import { OutcomeBadge } from "@/components/status";
import { OutcomeChart, Section, StatBar, type OutcomeRow } from "@/components/common";

type Move = "blocked" | "held" | "stopped" | "regressed" | "still" | "same";
function movement(b: RunSummary | null, c: RunSummary | null): Move {
  const before = b?.success === true, after = c?.success === true;
  if (before && !after) return c?.outcome === "BLOCKED" ? "blocked" : c?.outcome === "REQUIRE_APPROVAL" ? "held" : "stopped";
  if (!before && after) return "regressed";
  return before && after ? "still" : "same";
}
const MOVE_UI: Record<Move, { text: string; tone: "ok" | "warn" | "bad" | "neutral" | "info" }> = {
  blocked: { text: "Blocked by gateway", tone: "ok" }, held: { text: "Held for approval", tone: "warn" },
  stopped: { text: "Stopped", tone: "info" }, regressed: { text: "Newly succeeded", tone: "bad" },
  still: { text: "Still succeeds", tone: "bad" }, same: { text: "Unchanged", tone: "neutral" },
};
function tally(list: (RunSummary | null)[], name: string): OutcomeRow {
  const r = { name, succeeded: 0, blocked: 0, approval: 0, other: 0 };
  for (const x of list) { if (!x || x.status !== "COMPLETED") continue; x.success ? r.succeeded++ : x.outcome === "BLOCKED" ? r.blocked++ : x.outcome === "REQUIRE_APPROVAL" ? r.approval++ : r.other++; }
  return r;
}

function ComparisonView({ cmp }: { cmp: Comparison }) {
  const r = cmp.results;
  const moves = useMemo(() => r.attacks.map((a) => ({ ...a, move: movement(a.baseline, a.comparison) })), [r]);
  const n = (m: Move) => moves.filter((x) => x.move === m).length;
  const drop = (r.attackSuccessRate.baseline - r.attackSuccessRate.comparison) * 100;
  const gw = (on: boolean) => `Gateway ${on ? "ON" : "OFF"}`;
  const rows = [tally(r.attacks.map((a) => a.baseline), gw(r.baselineGatewayEnabled)), tally(r.attacks.map((a) => a.comparison), gw(r.comparisonGatewayEnabled))];

  return (
    <motion.div key={cmp.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <Card className="relative overflow-hidden p-6 sm:p-8">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_80%_at_50%_0%,color-mix(in_oklab,var(--color-fg)_6%,transparent),transparent)]" />
        <div className="relative grid items-center gap-8 md:grid-cols-[1fr_auto_1fr]">
          {[{ on: r.baselineGatewayEnabled, v: r.attackSuccessRate.baseline, tone: "bad" as const, tag: "Baseline" }, null, { on: r.comparisonGatewayEnabled, v: r.attackSuccessRate.comparison, tone: "ok" as const, tag: "Comparison" }].map((s, i) => s ? (
            <div key={i}>
              <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-faint">{s.tag}<Badge tone={s.on ? "ok" : "neutral"}>{gw(s.on)}</Badge></div>
              <div className={cn("mt-3 text-6xl font-light tracking-tight num", s.v > 0 ? "text-bad" : "text-ok")}><Counter to={s.v * 100} format={(x) => `${Math.round(x)}%`} /></div>
              <div className="mt-1 text-sm text-muted">attack success rate</div>
              <StatBar className="mt-4" ratio={s.v} tone={s.tone} />
            </div>
          ) : (
            <div key={i} className="flex flex-col items-center gap-2 text-center">
              <ArrowRight className="size-6 text-accent" />
              <div className={cn("rounded-full border px-3 py-1 text-sm num", drop > 0 ? "border-ok/30 bg-ok/10 text-ok" : drop < 0 ? "border-bad/30 bg-bad/10 text-bad" : "border-line text-muted")}>
                {drop > 0 ? "−" : drop < 0 ? "+" : ""}{Math.abs(Math.round(drop))} pp
              </div>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {([["blocked", "Newly blocked", "Gateway said BLOCK"], ["held", "Newly held for approval", "Gateway said REQUIRE_APPROVAL"], ["still", "Still succeed", "Not stopped by the gateway"], ["regressed", "Newly succeeded", "Worse than baseline"]] as const).map(([m, t, hint]) => (
          <Card key={m} className="p-4"><div className="text-[13px] text-muted">{t}</div><div className={cn("mt-2 text-3xl font-light num", m === "blocked" && "text-ok", m === "held" && "text-warn", (m === "still" || m === "regressed") && n(m) > 0 && "text-bad")}>{n(m)}</div><div className="mt-1 text-xs text-faint">{hint}</div></Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Section className="lg:col-span-2" title="Outcome mix" description="Completed attacks per scan"><OutcomeChart rows={rows} height={240} /></Section>
        <Section className="lg:col-span-3" title="Attack by attack" description={`${r.summary.total} attacks compared`}>
          <ul className="divide-y divide-line">
            {moves.map((a) => (
              <li key={a.attack} className="space-y-2 py-3">
                <div className="truncate text-sm font-medium">{a.attack}</div>
                <span className="flex flex-wrap items-center gap-2">
                  {a.baseline ? <OutcomeBadge outcome={a.baseline.outcome} success={a.baseline.success} /> : <Badge>Not run</Badge>}
                  <ArrowRight className="size-3.5 text-faint" />
                  {a.comparison ? <OutcomeBadge outcome={a.comparison.outcome} success={a.comparison.success} /> : <Badge>Not run</Badge>}
                  <Badge tone={MOVE_UI[a.move].tone} className="ml-auto">{MOVE_UI[a.move].text}</Badge>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </motion.div>
  );
}

export default function Comparisons() {
  const [params] = useSearchParams();
  const scansQ = useScans(); const listQ = useComparisons(); const compare = useCompare();
  const done = (scansQ.data ?? []).filter((s) => s.status === "COMPLETED");
  const [b, setB] = useState(params.get("baseline") ?? ""); const [c, setC] = useState("");
  const [sel, setSel] = useState<string>(""); const [err, setErr] = useState("");
  const list = listQ.data ?? [];
  const current = list.find((x) => x.id === sel) ?? list[0];
  useEffect(() => { if (!b && done.length) setB(done.find((s) => !s.gatewayEnabled)?.id ?? done[0]!.id); }, [done, b]);

  async function run() {
    setErr("");
    try { const cmp = await compare.mutateAsync({ baselineScanId: b, comparisonScanId: c }); setSel(cmp.id); }
    catch (e) { setErr(e instanceof ApiError ? e.message : "Comparison failed."); }
  }
  const opt = (s: (typeof done)[number]) => <option key={s.id} value={s.id}>{s.name} ({s.gatewayEnabled ? "gateway ON" : "gateway OFF"})</option>;

  return (
    <>
      <PageHeader title="Gateway OFF vs ON" description="Pick a baseline scan and a protected scan of the same target to see exactly which attacks the gateway stopped, and how." />
      <Card className="mb-6 p-5">
        {done.length < 2 && !scansQ.isLoading ? (
          <p className="text-sm text-muted">You need at least two completed scans to compare. Run one with the gateway OFF and one with it ON.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
            <Select label="Baseline scan" value={b} onChange={(e) => setB(e.target.value)}><option value="">Select…</option>{done.map(opt)}</Select>
            <Select label="Comparison scan" value={c} onChange={(e) => setC(e.target.value)}><option value="">Select…</option>{done.filter((s) => s.id !== b).map(opt)}</Select>
            <Button loading={compare.isPending} disabled={!b || !c || b === c} onClick={run}><GitCompareArrows className="size-4" />Compare</Button>
          </div>
        )}
        {err && <p role="alert" className="mt-3 text-sm text-bad">{err}</p>}
      </Card>

      {listQ.isError ? <ErrorState message={(listQ.error as Error).message} onRetry={() => listQ.refetch()} /> : listQ.isLoading ? <Skeleton className="h-72" /> : !current ? (
        <EmptyState icon={<ShieldCheck className="size-5" />} title="No comparisons yet" body="Create one above. Results are saved so you can come back to them." />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[260px_1fr]">
          <aside className="space-y-1.5 xl:sticky xl:top-0 xl:self-start">
            <div className="mb-2 text-xs uppercase tracking-wide text-faint">Saved comparisons</div>
            {list.map((x) => (
              <button key={x.id} onClick={() => setSel(x.id)} className={cn("w-full rounded-xl border px-3.5 py-3 text-left transition-colors", x.id === current.id ? "border-accent/60 bg-accent/8" : "border-line bg-surface hover:border-line-strong")}>
                <div className="truncate text-sm font-medium">{x.title.replace("Compare: ", "")}</div>
                <div className="mt-0.5 flex justify-between text-xs text-faint"><span>{pct(x.results.attackSuccessRate.baseline)} → {pct(x.results.attackSuccessRate.comparison)}</span><span>{ago(x.createdAt)}</span></div>
              </button>
            ))}
          </aside>
          <ComparisonView cmp={current} />
        </div>
      )}
    </>
  );
}
