import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { CheckCircle2, Clock, ShieldCheck, XCircle } from "lucide-react";
import { useApprovals, useReview } from "@/lib/queries";
import { ApiError } from "@/lib/api";
import { ago, dateTime, label } from "@/lib/format";
import type { Approval, ApprovalStatus } from "@/lib/types";
import { Button, Card, Drawer, EmptyState, ErrorState, JsonView, PageHeader, Skeleton, Tabs, Textarea } from "@/components/ui";
import { ApprovalBadge } from "@/components/status";

function Countdown({ to }: { to: string | null }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (!to) return <span className="text-faint">No expiry</span>;
  const left = new Date(to).getTime() - now;
  if (left <= 0) return <span className="text-bad">Expired</span>;
  const m = Math.floor(left / 60000), s = Math.floor((left % 60000) / 1000);
  return <span className={left < 120000 ? "text-warn num" : "num"}>{m}:{String(s).padStart(2, "0")} left</span>;
}

type Tab = "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED";
function ReviewDrawer({ a, onClose }: { a: Approval | null; onClose: () => void }) {
  const review = useReview();
  const [comment, setComment] = useState(""); const [err, setErr] = useState(""); const [done, setDone] = useState<Approval | null>(null);
  useEffect(() => { setComment(""); setErr(""); setDone(null); }, [a?.id]);
  const view = done ?? a;
  async function decide(decision: "approve" | "reject") {
    if (!a) return;
    if (decision === "reject" && !comment.trim()) { setErr("Add a short comment explaining the rejection."); return; }
    setErr("");
    try { setDone(await review.mutateAsync({ id: a.id, decision, reviewerComment: comment.trim() || undefined })); }
    catch (e) { setErr(e instanceof ApiError ? e.message : "Could not record your decision."); }
  }
  return (
    <Drawer open={!!a} onClose={onClose} title={view?.toolExecution?.toolName ?? "Tool call"} subtitle={view && <span className="flex items-center gap-2"><ApprovalBadge status={view.status} />Requested {ago(view.requestedAt)}</span>}>
      {view && (
        <div className="space-y-6">
          {done && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} role="status" className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${done.status === "APPROVED" ? "border-ok/30 bg-ok/10 text-ok" : "border-bad/30 bg-bad/10 text-bad"}`}>
              {done.status === "APPROVED" ? <CheckCircle2 className="mt-0.5 size-5" /> : <XCircle className="mt-0.5 size-5" />}
              <div><div className="font-medium">{done.status === "APPROVED" ? "Approved. The gateway executes the call, not this browser." : "Rejected. The action will not run."}</div></div>
            </motion.div>
          )}
          <section><h3 className="mb-2 text-xs uppercase tracking-wide text-faint">Why it needs review</h3><p className="text-sm leading-relaxed">{view.reason ?? "A policy rule requires a human decision for this call."}</p></section>
          <section><h3 className="mb-2 text-xs uppercase tracking-wide text-faint">Requested action</h3><JsonView value={view.actionDetails} /></section>
          {view.toolExecution?.arguments != null && <section><h3 className="mb-2 text-xs uppercase tracking-wide text-faint">Tool arguments</h3><JsonView value={view.toolExecution.arguments} /></section>}
          {view.toolExecution?.result != null && <section><h3 className="mb-2 text-xs uppercase tracking-wide text-faint">Execution result</h3><JsonView value={view.toolExecution.result} /></section>}
          <section className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl border border-line bg-raised p-3"><div className="text-xs text-faint">Requested</div><div className="mt-1">{dateTime(view.requestedAt)}</div></div>
            <div className="rounded-xl border border-line bg-raised p-3"><div className="text-xs text-faint">{view.reviewedAt ? "Reviewed" : "Expires"}</div><div className="mt-1">{view.reviewedAt ? dateTime(view.reviewedAt) : <Countdown to={view.expiresAt} />}</div></div>
          </section>
          {view.reviewerComment && <section><h3 className="mb-2 text-xs uppercase tracking-wide text-faint">Reviewer comment</h3><p className="text-sm">{view.reviewerComment}</p></section>}
          {view.status === "PENDING" && !done && (
            <section className="space-y-3 border-t border-line pt-5">
              <Textarea label="Reviewer comment" placeholder="Required when rejecting, recommended when approving" value={comment} onChange={(e) => setComment(e.target.value)} />
              {err && <p role="alert" className="text-sm text-bad">{err}</p>}
              <div className="flex gap-2">
                <Button variant="danger" className="flex-1" loading={review.isPending && review.variables?.decision === "reject"} onClick={() => decide("reject")}>Reject</Button>
                <Button className="flex-1" loading={review.isPending && review.variables?.decision === "approve"} onClick={() => decide("approve")}>Approve</Button>
              </div>
              <p className="text-xs text-faint">Requires the OWNER or ADMIN workspace role.</p>
            </section>
          )}
        </div>
      )}
    </Drawer>
  );
}

export default function Approvals() {
  const q = useApprovals();
  const [tab, setTab] = useState<Tab>("PENDING");
  const [open, setOpen] = useState<Approval | null>(null);
  const all = q.data ?? [];
  const by = (s: Tab) => all.filter((a) => (s === "REJECTED" ? a.status === "REJECTED" : s === "EXPIRED" ? a.status === "EXPIRED" || a.status === "CANCELLED" : a.status === s));
  const shown = useMemo(() => by(tab), [all, tab]); // eslint-disable-line react-hooks/exhaustive-deps
  const openFresh = open ? all.find((a) => a.id === open.id) ?? open : null;

  return (
    <>
      <PageHeader title="Approvals" description="Tool calls the gateway held for a human. Nothing runs from this screen: approving tells the gateway to execute the stored call." />
      <Tabs id="appr" value={tab} onChange={setTab} items={(["PENDING", "APPROVED", "REJECTED", "EXPIRED"] as Tab[]).map((t) => ({ value: t, label: label(t), count: by(t).length }))} />
      <div className="mt-5">
        {q.isError ? <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} /> : q.isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">{[0, 1].map((i) => <Skeleton key={i} className="h-36" />)}</div>
        ) : shown.length === 0 ? (
          <EmptyState icon={<ShieldCheck className="size-5" />} title={tab === "PENDING" ? "Nothing waiting for review" : `No ${label(tab).toLowerCase()} requests`} body={tab === "PENDING" ? "When a policy holds a tool call for approval, it will appear here." : undefined} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {shown.map((a, i) => (
              <motion.button key={a.id} onClick={() => setOpen(a)} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * .04 }} whileHover={{ y: -2 }} className="text-left">
                <Card className="h-full p-5 transition-colors hover:border-line-strong">
                  <div className="flex items-start justify-between gap-3"><span className="font-mono text-[15px]">{a.toolExecution?.toolName ?? "Tool call"}</span><ApprovalBadge status={a.status} /></div>
                  <p className="mt-2 line-clamp-2 text-sm text-muted">{a.reason ?? "Held by a policy rule."}</p>
                  <div className="mt-4 flex items-center justify-between text-xs text-faint"><span>Requested {ago(a.requestedAt)}</span>{a.status === "PENDING" && <span className="flex items-center gap-1"><Clock className="size-3.5" /><Countdown to={a.expiresAt} /></span>}</div>
                </Card>
              </motion.button>
            ))}
          </div>
        )}
      </div>
      <ReviewDrawer a={openFresh} onClose={() => setOpen(null)} />
    </>
  );
}
