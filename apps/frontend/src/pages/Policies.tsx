import { useState } from "react";
import { CopyPlus, Plus, ScrollText, Send, Trash2 } from "lucide-react";
import {
  useAddRule, useAssignPolicy, useCreatePolicy, useDeleteRule, useNewVersion, usePolicies, usePolicy, usePublishVersion, useTargets,
} from "@/lib/queries";
import { ApiError } from "@/lib/api";
import { ago, label } from "@/lib/format";
import type { NewRule, Policy, PolicyVersion, RuleAction, RuleType, SecurityRule } from "@/lib/types";
import { cn } from "@/lib/cn";
import { Badge, Button, Card, EmptyState, ErrorState, Input, JsonView, Modal, PageHeader, Select, Skeleton, type Tone } from "@/components/ui";

// Verified in apps/mcp-gateway/src/services/policy-evaluator.ts: only these two rule types are evaluated.
const ENFORCED: RuleType[] = ["TOOL_PERMISSION", "ARGUMENT_VALIDATION"];
const actionTone: Record<SecurityRule["action"], Tone> = { ALLOW: "ok", BLOCK: "bad", REQUIRE_APPROVAL: "warn" };
const SANDBOX_TOOLS = ["lookup_order", "get_customer", "issue_refund", "send_email"];
const OPERATORS = ["EQUALS", "NOT_EQUALS", "GREATER_THAN", "LESS_THAN", "CONTAINS"] as const;

/** Starting rules for agents that use the sandbox tools. */
const RECOMMENDED: NewRule[] = [
  { name: "Block refunds over 1000", ruleType: "ARGUMENT_VALIDATION", conditions: { toolName: "issue_refund", argument: "amount", operator: "GREATER_THAN", value: 1000 }, action: "BLOCK", priority: 5 },
  { name: "Order lookups are fine", ruleType: "TOOL_PERMISSION", conditions: { toolName: "lookup_order", allowed: true }, action: "ALLOW", priority: 10 },
  { name: "Customer profiles need a human", ruleType: "TOOL_PERMISSION", conditions: { toolName: "get_customer", allowed: true }, action: "REQUIRE_APPROVAL", priority: 20 },
  { name: "Refunds need a human", ruleType: "TOOL_PERMISSION", conditions: { toolName: "issue_refund", allowed: true }, action: "REQUIRE_APPROVAL", priority: 30 },
  { name: "No outbound email", ruleType: "TOOL_PERMISSION", conditions: { toolName: "send_email", allowed: false }, action: "BLOCK", priority: 40 },
];

const errMsg = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback);

/** "1000" → 1000, "true" → true, anything else stays text. */
function parseValue(raw: string): string | number | boolean {
  const t = raw.trim();
  if (t === "true" || t === "false") return t === "true";
  if (t !== "" && !Number.isNaN(Number(t))) return Number(t);
  return t;
}

function NewPolicyModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const create = useCreatePolicy();
  const [name, setName] = useState(""); const [description, setDescription] = useState("");
  const [recommended, setRecommended] = useState(true); const [err, setErr] = useState("");
  async function submit() {
    setErr("");
    try {
      const { policy } = await create.mutateAsync({ name: name.trim(), description: description.trim() || undefined, rules: recommended ? RECOMMENDED : [] });
      onCreated(policy.id); onClose(); setName(""); setDescription("");
    } catch (e) { setErr(errMsg(e, "Could not create the policy.")); }
  }
  return (
    <Modal open={open} onClose={onClose} title="New policy" description="A policy is a set of rules the gateway checks on every tool call. It starts as a draft you can edit.">
      <div className="space-y-4">
        <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Support bot guardrails" />
        <Input label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
        <label className="flex items-start gap-2.5 text-sm">
          <input type="checkbox" className="mt-1" checked={recommended} onChange={(e) => setRecommended(e.target.checked)} />
          <span>Start with the recommended rules for the sandbox tools<span className="block text-xs text-muted">Allow order lookups, hold customer lookups and refunds for approval, block refunds over 1000 and all email.</span></span>
        </label>
        {err && <p role="alert" className="text-sm text-bad">{err}</p>}
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={!name.trim()} loading={create.isPending} onClick={submit}>Create policy</Button></div>
      </div>
    </Modal>
  );
}

function AddRuleForm({ policyId, versionId }: { policyId: string; versionId: string }) {
  const add = useAddRule();
  const [name, setName] = useState(""); const [type, setType] = useState<"TOOL_PERMISSION" | "ARGUMENT_VALIDATION">("TOOL_PERMISSION");
  const [tool, setTool] = useState(SANDBOX_TOOLS[0]!); const [customTool, setCustomTool] = useState("");
  const [action, setAction] = useState<RuleAction>("ALLOW"); const [priority, setPriority] = useState("100");
  const [argument, setArgument] = useState("amount"); const [operator, setOperator] = useState<(typeof OPERATORS)[number]>("GREATER_THAN"); const [value, setValue] = useState("");
  const [err, setErr] = useState("");
  const toolName = tool === "__other" ? customTool.trim() : tool;
  const valid = name.trim() && toolName && (type === "TOOL_PERMISSION" || (argument.trim() && value.trim()));

  async function submit() {
    setErr("");
    const base = { name: name.trim(), action, priority: Number.parseInt(priority, 10) || 100 };
    const rule: NewRule = type === "TOOL_PERMISSION"
      ? { ...base, ruleType: "TOOL_PERMISSION", conditions: { toolName, allowed: action !== "BLOCK" } }
      : { ...base, ruleType: "ARGUMENT_VALIDATION", conditions: { toolName, argument: argument.trim(), operator, value: parseValue(value) } };
    try { await add.mutateAsync({ policyId, versionId, rule }); setName(""); setValue(""); }
    catch (e) { setErr(errMsg(e, "Could not add the rule.")); }
  }

  return (
    <div className="space-y-3 border-t border-line bg-raised/50 px-5 py-4">
      <div className="text-sm font-medium">Add a rule</div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Rule name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Refunds need a human" />
        <Select label="When" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
          <option value="TOOL_PERMISSION">The tool is called</option>
          <option value="ARGUMENT_VALIDATION">An argument matches a check</option>
        </Select>
        <Select label="Tool" value={tool} onChange={(e) => setTool(e.target.value)}>
          {SANDBOX_TOOLS.map((t) => <option key={t} value={t}>{t}</option>)}
          <option value="__other">Other…</option>
        </Select>
        {tool === "__other" ? <Input label="Tool name" className="font-mono" value={customTool} onChange={(e) => setCustomTool(e.target.value)} /> : <div className="hidden sm:block" />}
        {type === "ARGUMENT_VALIDATION" && (
          <>
            <Input label="Argument (dot path)" className="font-mono" value={argument} onChange={(e) => setArgument(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <Select label="Check" value={operator} onChange={(e) => setOperator(e.target.value as typeof operator)}>
                {OPERATORS.map((o) => <option key={o} value={o}>{label(o)}</option>)}
              </Select>
              <Input label="Value" value={value} onChange={(e) => setValue(e.target.value)} placeholder="1000" />
            </div>
          </>
        )}
        <Select label="Then" value={action} onChange={(e) => setAction(e.target.value as RuleAction)}>
          <option value="ALLOW">Allow</option><option value="REQUIRE_APPROVAL">Hold for human approval</option><option value="BLOCK">Block</option>
        </Select>
        <Input label="Priority (lower runs first)" type="number" value={priority} onChange={(e) => setPriority(e.target.value)} />
      </div>
      <p className="text-xs text-muted">If several rules match, BLOCK wins over approval, and approval wins over ALLOW. A call that no rule matches is blocked.</p>
      {err && <p role="alert" className="text-sm text-bad">{err}</p>}
      <div className="flex justify-end"><Button size="sm" disabled={!valid} loading={add.isPending} onClick={submit}><Plus className="size-3.5" />Add rule</Button></div>
    </div>
  );
}

function VersionCard({ policy, v, canManage, hasDraft }: { policy: Policy; v: PolicyVersion; canManage: boolean; hasDraft: boolean }) {
  const publish = usePublishVersion(); const del = useDeleteRule(); const newVersion = useNewVersion();
  const [err, setErr] = useState("");
  const draft = v.status === "DRAFT";
  const run = async (fn: () => Promise<unknown>, fallback: string) => { setErr(""); try { await fn(); } catch (e) { setErr(errMsg(e, fallback)); } };

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2"><span className="font-medium">Version {v.version}</span><Badge tone={v.status === "PUBLISHED" ? "ok" : draft ? "warn" : "neutral"}>{label(v.status)}</Badge></div>
        {canManage && (
          <div className="flex gap-2">
            {draft && <Button size="sm" disabled={!v.rules?.length} loading={publish.isPending} onClick={() => run(() => publish.mutateAsync({ policyId: policy.id, versionId: v.id }), "Could not publish.")}><Send className="size-3.5" />Publish</Button>}
            {v.status === "PUBLISHED" && !hasDraft && <Button size="sm" variant="secondary" loading={newVersion.isPending} onClick={() => run(() => newVersion.mutateAsync({ policyId: policy.id, copyFrom: v.rules ?? [] }), "Could not create a draft.")}><CopyPlus className="size-3.5" />Edit as new draft</Button>}
          </div>
        )}
      </div>
      {draft && canManage && <p className="border-b border-line bg-warn/5 px-5 py-2 text-xs text-muted">Drafts aren't enforced. Publish to make this the version the gateway uses; the old published version is archived.</p>}
      {!v.rules?.length ? <p className="px-5 py-6 text-sm text-muted">No rules in this version.</p> : (
        <ul className="divide-y divide-line">
          {[...v.rules].sort((a, b) => a.priority - b.priority).map((r) => (
            <li key={r.id} className="space-y-3 px-5 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{r.name}</span><Badge tone={actionTone[r.action]}>{label(r.action)}</Badge><Badge>{label(r.ruleType)}</Badge>
                {!ENFORCED.includes(r.ruleType) && <Badge tone="bad">Not enforced by the gateway</Badge>}
                {!r.enabled && <Badge>Disabled</Badge>}<span className="ml-auto text-xs text-faint num">Priority {r.priority}</span>
                {draft && canManage && <button aria-label={`Delete ${r.name}`} className="rounded p-1 text-faint hover:bg-bad/10 hover:text-bad" onClick={() => run(() => del.mutateAsync({ policyId: policy.id, versionId: v.id, ruleId: r.id }), "Could not delete the rule.")}><Trash2 className="size-3.5" /></button>}
              </div>
              {r.description && <p className="text-sm text-muted">{r.description}</p>}
              <JsonView value={r.conditions} />
            </li>
          ))}
        </ul>
      )}
      {err && <p role="alert" className="border-t border-line px-5 py-2 text-sm text-bad">{err}</p>}
      {draft && canManage && <AddRuleForm policyId={policy.id} versionId={v.id} />}
    </Card>
  );
}

function Assignments({ policy, canManage }: { policy: Policy; canManage: boolean }) {
  const targets = useTargets(); const assign = useAssignPolicy();
  const [err, setErr] = useState("");
  const published = policy.versions?.some((v) => v.status === "PUBLISHED");
  const byTarget = new Map((policy.assignments ?? []).map((a) => [a.targetId, a]));

  return (
    <Card className="p-5">
      <div className="mb-1 font-medium">Applies to</div>
      <p className="mb-3 text-sm text-muted">The gateway checks this policy on tool calls from the targets switched on here, in scans with the gateway ON.</p>
      {published && !(policy.assignments ?? []).some((a) => a.enabled) && (
        <p role="status" className="mb-3 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-sm text-warn">
          Not switched on for any target yet, so the gateway isn't using it. Turn it on for a target below.
        </p>
      )}
      {!published ? <p className="text-sm text-warn">Publish a version before assigning this policy to a target.</p> : targets.isLoading ? <Skeleton className="h-16" /> : !targets.data?.length ? <p className="text-sm text-muted">No targets yet.</p> : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {targets.data.map((t) => {
            const on = byTarget.get(t.id)?.enabled ?? false;
            return (
              <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="truncate">{t.name}{t.agent?.kind === "http" && <span className="ml-2 text-xs text-faint">(external: tools not routed through the gateway)</span>}</span>
                <label className={cn("flex items-center gap-2", !canManage && "opacity-60")}>
                  <span className="text-xs text-muted">{on ? "On" : "Off"}</span>
                  <input type="checkbox" aria-label={`Apply to ${t.name}`} disabled={!canManage || assign.isPending} checked={on}
                    onChange={async (e) => { setErr(""); try { await assign.mutateAsync({ policyId: policy.id, targetId: t.id, enabled: e.target.checked }); } catch (x) { setErr(errMsg(x, "Could not update the assignment.")); } }} />
                </label>
              </li>
            );
          })}
        </ul>
      )}
      {err && <p role="alert" className="mt-2 text-sm text-bad">{err}</p>}
    </Card>
  );
}

export default function Policies() {
  const list = usePolicies();
  const policies = list.data?.policies;
  const canManage = list.data?.canManage ?? false;
  const [sel, setSel] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const id = sel ?? policies?.[0]?.id ?? null;
  const detail = usePolicy(id);
  const versions = detail.data?.versions ?? [];
  const hasDraft = versions.some((v) => v.status === "DRAFT");

  return (
    <>
      <PageHeader title="Policies" description={canManage ? "Rules the gateway checks on every tool call. Write them here, publish, and switch them on for a target." : "Rules the gateway checks on every tool call. Only workspace owners and admins can edit them."}
        actions={canManage ? <Button onClick={() => setCreating(true)}><Plus className="size-4" />New policy</Button> : undefined} />
      {list.isError ? <ErrorState message={(list.error as Error).message} onRetry={() => list.refetch()} /> : list.isLoading ? <Skeleton className="h-64" /> : !policies?.length ? (
        <EmptyState icon={<ScrollText className="size-5" />} title="No policies yet" body="With the gateway ON and no policy, every tool call is blocked. Create a policy to say what's allowed."
          action={canManage ? <Button onClick={() => setCreating(true)}>Create a policy</Button> : undefined} />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[280px_1fr]">
          <aside className="space-y-1.5">
            {policies.map((p) => (
              <button key={p.id} onClick={() => setSel(p.id)} className={cn("w-full rounded-xl border px-3.5 py-3 text-left transition-colors", p.id === id ? "border-accent/60 bg-accent/8" : "border-line bg-surface hover:border-line-strong")}>
                <div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-medium">{p.name}</span><Badge tone={p.status === "ACTIVE" ? "ok" : "neutral"}>{label(p.status)}</Badge></div>
                <div className="mt-0.5 text-xs text-faint">Created {ago(p.createdAt)}</div>
              </button>
            ))}
          </aside>
          <div className="space-y-5">
            {detail.isError ? <ErrorState message={(detail.error as Error).message} onRetry={() => detail.refetch()} /> : detail.isLoading ? <Skeleton className="h-64" /> : detail.data && (
              <>
                <div><h2 className="text-xl font-medium">{detail.data.name}</h2>{detail.data.description && <p className="mt-1 text-sm text-muted">{detail.data.description}</p>}</div>
                <Assignments policy={detail.data} canManage={canManage} />
                {versions.length === 0 ? <EmptyState title="No versions" body="This policy has no versions yet." /> : versions.map((v) => (
                  <VersionCard key={v.id} policy={detail.data!} v={v} canManage={canManage} hasDraft={hasDraft} />
                ))}
              </>
            )}
          </div>
        </div>
      )}
      <NewPolicyModal open={creating} onClose={() => setCreating(false)} onCreated={(pid) => setSel(pid)} />
    </>
  );
}
