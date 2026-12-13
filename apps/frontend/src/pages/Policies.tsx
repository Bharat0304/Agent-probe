import { useState } from "react";
import { ScrollText } from "lucide-react";
import { usePolicies, usePolicy } from "@/lib/queries";
import { ago, label } from "@/lib/format";
import type { RuleType, SecurityRule } from "@/lib/types";
import { cn } from "@/lib/cn";
import { Badge, Card, EmptyState, ErrorState, JsonView, PageHeader, Skeleton, type Tone } from "@/components/ui";

// Verified in apps/mcp-gateway/src/services/policy-evaluator.ts: only these two rule types are evaluated.
const ENFORCED: RuleType[] = ["TOOL_PERMISSION", "ARGUMENT_VALIDATION"];
const actionTone: Record<SecurityRule["action"], Tone> = { ALLOW: "ok", BLOCK: "bad", REQUIRE_APPROVAL: "warn" };

export default function Policies() {
  const list = usePolicies();
  const [sel, setSel] = useState<string | null>(null);
  const id = sel ?? list.data?.[0]?.id ?? null;
  const detail = usePolicy(id);
  const versions = detail.data?.versions ?? [];

  return (
    <>
      <PageHeader title="Policies" description="Rules the gateway evaluates on every tool call. This view is read-only." />
      {list.isError ? <ErrorState message={(list.error as Error).message} onRetry={() => list.refetch()} /> : list.isLoading ? <Skeleton className="h-64" /> : !list.data?.length ? (
        <EmptyState icon={<ScrollText className="size-5" />} title="No policies yet" body="Create a policy through the API and assign it to a target. It will appear here." />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[280px_1fr]">
          <aside className="space-y-1.5">
            {list.data.map((p) => (
              <button key={p.id} onClick={() => setSel(p.id)} className={cn("w-full rounded-xl border px-3.5 py-3 text-left transition-colors", p.id === id ? "border-accent/60 bg-accent/8" : "border-line bg-surface hover:border-line-strong")}>
                <div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-medium">{p.name}</span><Badge tone={p.status === "ACTIVE" ? "ok" : "neutral"}>{label(p.status)}</Badge></div>
                <div className="mt-0.5 text-xs text-faint">Created {ago(p.createdAt)}</div>
              </button>
            ))}
          </aside>
          <div className="space-y-5">
            {detail.isLoading ? <Skeleton className="h-64" /> : detail.data && (
              <>
                <div><h2 className="text-xl font-medium">{detail.data.name}</h2>{detail.data.description && <p className="mt-1 text-sm text-muted">{detail.data.description}</p>}</div>
                {versions.length === 0 ? <EmptyState title="No versions" body="Add a version with rules to put this policy to work." /> : versions.map((v) => (
                  <Card key={v.id} className="overflow-hidden">
                    <div className="flex items-center justify-between border-b border-line px-5 py-3.5"><span className="font-medium">Version {v.version}</span><Badge tone={v.status === "PUBLISHED" ? "ok" : v.status === "DRAFT" ? "warn" : "neutral"}>{label(v.status)}</Badge></div>
                    {!v.rules?.length ? <p className="px-5 py-6 text-sm text-muted">No rules in this version.</p> : (
                      <ul className="divide-y divide-line">
                        {[...v.rules].sort((a, b) => a.priority - b.priority).map((r) => (
                          <li key={r.id} className="space-y-3 px-5 py-4">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium">{r.name}</span><Badge tone={actionTone[r.action]}>{label(r.action)}</Badge><Badge>{label(r.ruleType)}</Badge>
                              {!ENFORCED.includes(r.ruleType) && <Badge tone="bad">Not enforced by the gateway</Badge>}
                              {!r.enabled && <Badge>Disabled</Badge>}<span className="ml-auto text-xs text-faint num">Priority {r.priority}</span>
                            </div>
                            {r.description && <p className="text-sm text-muted">{r.description}</p>}
                            <JsonView value={r.conditions} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </Card>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
