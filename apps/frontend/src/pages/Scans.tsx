import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { motion } from "motion/react";
import { ArrowUpDown, Crosshair, Search } from "lucide-react";
import { useScans } from "@/lib/queries";
import { ago, duration } from "@/lib/format";
import type { ScanStatus } from "@/lib/types";
import { Button, Card, EmptyState, ErrorState, Input, PageHeader, Select, Skeleton } from "@/components/ui";
import { GatewayBadge, ScanStatusBadge } from "@/components/status";
import { StatBar } from "@/components/common";
import NewScanModal from "@/components/scans/NewScanModal";

export default function Scans() {
  const q = useScans();
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(""); const [status, setStatus] = useState<"" | ScanStatus>(""); const [gw, setGw] = useState(""); const [asc, setAsc] = useState(false);
  const modal = params.get("new") === "1";

  const rows = useMemo(() => {
    const list = (q.data ?? []).filter((s) =>
      (!text || s.name.toLowerCase().includes(text.toLowerCase())) && (!status || s.status === status) &&
      (!gw || String(s.gatewayEnabled) === gw));
    return list.sort((a, b) => (asc ? 1 : -1) * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()));
  }, [q.data, text, status, gw, asc]);

  return (
    <>
      <PageHeader title="Security scans" description="Every scan attacks one target with a set of attacks. Open a scan to investigate each attempt."
        actions={<Button onClick={() => setParams({ new: "1" })}><Crosshair className="size-4" />New scan</Button>} />
      <NewScanModal open={modal} onClose={() => setParams({})} />

      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_170px_170px_auto]">
        <div className="relative"><Search className="absolute left-3 top-3 size-4 text-faint" /><Input aria-label="Search scans" placeholder="Search scans" value={text} onChange={(e) => setText(e.target.value)} className="pl-9" /></div>
        <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as "" | ScanStatus)}>
          <option value="">All statuses</option>{(["PENDING", "QUEUED", "RUNNING", "COMPLETED", "FAILED", "CANCELLED"] as ScanStatus[]).map((s) => <option key={s} value={s}>{s[0] + s.slice(1).toLowerCase()}</option>)}
        </Select>
        <Select aria-label="Gateway" value={gw} onChange={(e) => setGw(e.target.value)}><option value="">Any gateway mode</option><option value="true">Gateway ON</option><option value="false">Gateway OFF</option></Select>
        <Button variant="secondary" onClick={() => setAsc((a) => !a)}><ArrowUpDown className="size-4" />{asc ? "Oldest" : "Newest"}</Button>
      </div>

      {q.isError ? <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} /> : q.isLoading ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : rows.length === 0 ? (
        <EmptyState icon={<Crosshair className="size-5" />} title={q.data?.length ? "No scans match your filters" : "No scans yet"} body={q.data?.length ? "Try clearing the search or filters." : "Run your first scan to see how your agent holds up."} />
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,2.2fr)_130px_130px_1.2fr_120px_100px] gap-4 border-b border-line px-5 py-3 text-xs uppercase tracking-wide text-faint md:grid">
            <span>Scan</span><span>Gateway</span><span>Status</span><span>Progress</span><span>Started</span><span className="text-right">Duration</span>
          </div>
          <ul>
            {rows.map((s, i) => (
              <motion.li key={s.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * .03 }} className="border-b border-line last:border-0">
                <Link to={`/app/scans/${s.id}`} className="grid gap-2 px-5 py-4 transition-colors hover:bg-raised/60 md:grid-cols-[minmax(0,2.2fr)_130px_130px_1.2fr_120px_100px] md:items-center md:gap-4">
                  <span className="truncate font-medium">{s.name}</span>
                  <span><GatewayBadge on={s.gatewayEnabled} /></span>
                  <span><ScanStatusBadge status={s.status} /></span>
                  <span className="flex items-center gap-3"><StatBar className="flex-1" ratio={s.totalAttacks ? s.completedAttacks / s.totalAttacks : 0} tone="accent" /><span className="text-xs text-muted num">{s.completedAttacks}/{s.totalAttacks}</span></span>
                  <span className="text-sm text-muted">{ago(s.startedAt ?? s.createdAt)}</span>
                  <span className="text-sm text-muted num md:text-right">{duration(s.startedAt, s.completedAt)}</span>
                </Link>
              </motion.li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
