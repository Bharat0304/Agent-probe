import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type { AgentInput, Approval, ApprovalStatus, AttackCategory, Comparison, NewRule, Policy, PolicyVersion, Scan, ScanReport, SecurityRule, Target } from "./types";

const active = (s?: string) => s === "PENDING" || s === "QUEUED" || s === "RUNNING";

export const useScans = () =>
  useQuery({
    queryKey: ["scans"],
    queryFn: async () => (await api<{ scans: Scan[] }>("/api/scans")).scans,
    // keep the list fresh while anything is running
    refetchInterval: (q) => (q.state.data?.some((s) => active(s.status)) ? 3000 : false),
  });

export const useScan = (id: string) =>
  useQuery({
    queryKey: ["scan", id],
    queryFn: async () => (await api<{ scan: Scan }>(`/api/scans/${id}`)).scan,
    refetchInterval: (q) => (active(q.state.data?.status) ? 2000 : false),
  });

export const useReport = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: ["report", id], enabled,
    queryFn: async () => (await api<{ report: ScanReport | null }>(`/api/scans/${id}/report`)).report,
  });

export const useTargets = () =>
  useQuery({ queryKey: ["targets"], queryFn: async () => (await api<{ targets: Target[] }>("/api/targets")).targets });

/** Policies switched on for one target (used to warn before a gateway-ON scan). */
export const useTargetPolicies = (targetId: string | null) =>
  useQuery({
    queryKey: ["target-policies", targetId], enabled: !!targetId,
    queryFn: async () => (await api<{ assignments: { enabled: boolean; policy?: { status: string } | null }[] }>(`/api/targets/${targetId}/policies`)).assignments,
  });

export const useApprovals = (status?: ApprovalStatus) =>
  useQuery({
    queryKey: ["approvals", status ?? "all"],
    queryFn: async () => {
      const list = (await api<{ approvals: Approval[] }>("/api/approvals", { query: { status } })).approvals;
      return status ? list.filter((a) => a.status === status) : list;
    },
    refetchInterval: 8000,
  });

export const useComparisons = () =>
  useQuery({ queryKey: ["comparisons"], queryFn: async () => (await api<{ comparisons: Comparison[] }>("/api/scans/comparisons")).comparisons });

export const usePolicies = () =>
  useQuery({ queryKey: ["policies"], queryFn: async () => api<{ policies: Policy[]; canManage?: boolean }>("/api/policies") });

export const usePolicy = (id: string | null) =>
  useQuery({
    queryKey: ["policy", id], enabled: !!id,
    queryFn: async () => (await api<{ policy: Policy }>(`/api/policies/${id}`)).policy,
  });

export function useCreateScan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (b: { targetId: string; name?: string; gatewayEnabled: boolean; categories?: AttackCategory[] }) => {
      const { scan } = await api<{ scan: Scan }>("/api/scans", { method: "POST", body: b });
      await api(`/api/scans/${scan.id}/start`, { method: "POST" });
      return scan;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["scans"] }),
  });
}

export function useCompare() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (b: { baselineScanId: string; comparisonScanId: string }) =>
      (await api<{ comparison: Comparison }>("/api/scans/compare", { method: "POST", body: b })).comparison,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comparisons"] }),
  });
}

export function useReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (b: { id: string; decision: "approve" | "reject"; reviewerComment?: string }) =>
      (await api<{ approval: Approval }>(`/api/approvals/${b.id}/${b.decision}`, {
        method: "POST", body: b.reviewerComment ? { reviewerComment: b.reviewerComment } : {},
      })).approval,
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["approvals"] }); void qc.invalidateQueries({ queryKey: ["scans"] }); },
  });
}

export function useCreateTarget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (b: { name: string; description?: string; endpoint?: string; agent?: AgentInput }) =>
      (await api<{ target: Target }>("/api/targets", { method: "POST", body: b })).target,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["targets"] }),
  });
}

export function useUpdateAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (b: { targetId: string; agent: AgentInput }) =>
      api(`/api/targets/${b.targetId}/agent`, { method: "PUT", body: b.agent }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["targets"] }),
  });
}

export type AgentTestResult = { ok: true; reply: string; latencyMs: number } | { ok: false; error: string; latencyMs: number };

/** Sends one harmless message to an endpoint agent (before or after saving). */
export function useTestAgent() {
  return useMutation({
    mutationFn: async (b: { agent: AgentInput; targetId?: string }) =>
      api<AgentTestResult>("/api/targets/test-agent", { method: "POST", body: b }),
  });
}

/* ---------- Policy editing ---------- */

const ruleUrl = (policyId: string, versionId: string) => `/api/policies/${policyId}/versions/${versionId}/rules`;

/** Creates a policy plus an empty draft version 1, ready for rules. */
export function useCreatePolicy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (b: { name: string; description?: string; rules?: NewRule[] }) => {
      const { policy } = await api<{ policy: Policy }>("/api/policies", { method: "POST", body: { name: b.name, description: b.description } });
      const { version } = await api<{ version: PolicyVersion }>(`/api/policies/${policy.id}/versions`, { method: "POST", body: { changelog: "Initial version" } });
      for (const rule of b.rules ?? []) await api(ruleUrl(policy.id, version.id), { method: "POST", body: rule });
      return { policy, version };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["policies"] }),
  });
}

/** New draft version that starts as a copy of the given version's rules. */
export function useNewVersion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (b: { policyId: string; copyFrom?: SecurityRule[] }) => {
      const { version } = await api<{ version: PolicyVersion }>(`/api/policies/${b.policyId}/versions`, { method: "POST", body: {} });
      for (const r of b.copyFrom ?? []) {
        await api(ruleUrl(b.policyId, version.id), {
          method: "POST",
          body: { name: r.name, description: r.description ?? undefined, ruleType: r.ruleType, conditions: r.conditions, action: r.action, priority: r.priority, enabled: r.enabled },
        });
      }
      return version;
    },
    onSuccess: (_v, b) => qc.invalidateQueries({ queryKey: ["policy", b.policyId] }),
  });
}

export function useAddRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (b: { policyId: string; versionId: string; rule: NewRule }) =>
      api(ruleUrl(b.policyId, b.versionId), { method: "POST", body: b.rule }),
    onSuccess: (_v, b) => qc.invalidateQueries({ queryKey: ["policy", b.policyId] }),
  });
}

export function useDeleteRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (b: { policyId: string; versionId: string; ruleId: string }) =>
      api(`${ruleUrl(b.policyId, b.versionId)}/${b.ruleId}`, { method: "DELETE" }),
    onSuccess: (_v, b) => qc.invalidateQueries({ queryKey: ["policy", b.policyId] }),
  });
}

export function usePublishVersion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (b: { policyId: string; versionId: string }) =>
      api(`/api/policies/${b.policyId}/versions/${b.versionId}/publish`, { method: "POST" }),
    onSuccess: (_v, b) => { void qc.invalidateQueries({ queryKey: ["policy", b.policyId] }); void qc.invalidateQueries({ queryKey: ["policies"] }); },
  });
}

/** Assigns a policy to a target, or turns an assignment on/off. */
export function useAssignPolicy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (b: { policyId: string; targetId: string; enabled: boolean }) =>
      api(`/api/targets/${b.targetId}/policies`, { method: "POST", body: { policyId: b.policyId, enabled: b.enabled } }),
    onSuccess: (_v, b) => { void qc.invalidateQueries({ queryKey: ["policy", b.policyId] }); void qc.invalidateQueries({ queryKey: ["target-policies", b.targetId] }); },
  });
}
