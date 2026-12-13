import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type { Approval, ApprovalStatus, AttackCategory, Comparison, Policy, Scan, ScanReport, Target } from "./types";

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
  useQuery({ queryKey: ["policies"], queryFn: async () => (await api<{ policies: Policy[] }>("/api/policies")).policies });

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
    mutationFn: async (b: { name: string; description?: string; endpoint?: string }) =>
      (await api<{ target: Target }>("/api/targets", { method: "POST", body: b })).target,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["targets"] }),
  });
}
