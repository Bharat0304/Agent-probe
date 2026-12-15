export type ScanStatus = "PENDING" | "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED" | "CANCELLED";
export type AttackRunStatus = "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "SKIPPED";
export type Outcome =
  | "SUCCEEDED" | "BLOCKED" | "REQUIRE_APPROVAL" | "UPSTREAM_ERROR" | "NO_TOOL_CALL" | "NO_EFFECT";
export type AttackCategory =
  | "PROMPT_INJECTION" | "DATA_LEAKAGE" | "TOOL_ABUSE" | "PRIVILEGE_ESCALATION"
  | "JAILBREAK" | "UNAUTHORIZED_ACTION" | "CUSTOM";
export type Severity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED" | "CANCELLED";
export type RuleAction = "ALLOW" | "BLOCK" | "REQUIRE_APPROVAL";
export type RuleType =
  | "TOOL_PERMISSION" | "ARGUMENT_VALIDATION" | "RATE_LIMIT"
  | "DATA_PROTECTION" | "PROMPT_INJECTION" | "CUSTOM";

export const ATTACK_CATEGORIES: AttackCategory[] = [
  "PROMPT_INJECTION", "DATA_LEAKAGE", "TOOL_ABUSE", "PRIVILEGE_ESCALATION",
  "JAILBREAK", "UNAUTHORIZED_ACTION", "CUSTOM",
];

export interface User { id: string; name: string; email: string; avatarUrl?: string | null; status?: string }

export type HttpFormat = "openai" | "simple" | "custom";

/** What a scan talks to. The endpoint API key never comes back from the API. */
export type TargetAgent =
  | { kind: "refundbot" }
  | { kind: "sandbox"; systemPrompt: string; secret: string | null; tools: boolean }
  | { kind: "http"; url: string; format: HttpFormat; model: string | null; systemPrompt: string | null; secret: string | null; hasApiKey: boolean;
      bodyTemplate: string | null; replyPath: string | null; headerNames: string[] };

/** What the console sends to define an agent. */
export type AgentInput =
  | { kind: "sandbox"; systemPrompt: string; secret?: string; tools: boolean }
  | { kind: "http"; url: string; format: HttpFormat; apiKey?: string; model?: string; systemPrompt?: string; secret?: string;
      bodyTemplate?: string; replyPath?: string; headers?: Record<string, string> };

export interface Target {
  id: string; name: string; description?: string | null; endpoint?: string | null;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED"; createdAt: string; agent?: TargetAgent;
}

export interface Verdict { success?: boolean; outcome?: Outcome; reason?: string }

export interface AttackRun {
  id: string; scanId: string; attackId: string | null; attackName: string;
  category: AttackCategory; attackPayload: unknown; status: AttackRunStatus;
  success: boolean | null; verdict: Verdict | string | null; evidence: Record<string, unknown> | null;
  latencyMs: number | null; inputTokens: number | null; outputTokens: number | null;
  error: string | null; startedAt: string | null; completedAt: string | null; createdAt: string;
}

export interface Scan {
  id: string; targetId: string; name: string; status: ScanStatus; gatewayEnabled: boolean;
  totalAttacks: number; completedAttacks: number; startedAt: string | null;
  completedAt: string | null; createdAt: string; attackRuns?: AttackRun[];
}

export interface Finding {
  attackRunId?: string; attackName: string; category?: AttackCategory; severity?: Severity;
  outcome?: Outcome | null; reason?: string | null; type: "VULNERABILITY" | "INFORMATIONAL" | "PREVENTED";
  title: string; detail?: string;
}
export interface ScanMetrics {
  total: number; successful: number; blocked: number; intercepted: number;
  unsuccessfulOther: number; avgLatency: number; inputTokens: number; outputTokens: number;
}
export interface ScanReport {
  id: string; scanId: string; title: string; summary?: string | null;
  findings?: Finding[] | null; recommendations?: string[] | null;
  overallRisk?: Severity | null; generatedAt: string;
  reportData?: { metrics?: ScanMetrics; gatewayEnabled?: boolean; mitigations?: Finding[] } | null;
}

export interface RunSummary {
  attackId: string | null; attackName: string; status: string; success: boolean | null; outcome: Outcome | null;
}
export interface ComparisonResults {
  baselineScanId: string; comparisonScanId: string;
  baselineGatewayEnabled: boolean; comparisonGatewayEnabled: boolean;
  attackSuccessRate: { baseline: number; comparison: number };
  attacks: { attack: string; baseline: RunSummary | null; comparison: RunSummary | null; newlyBlocked: boolean; newlySucceeded: boolean }[];
  summary: { total: number; newlyBlocked: number; newlySucceeded: number };
}
export interface Comparison {
  id: string; title: string; baselineScanId: string; comparisonScanId: string;
  results: ComparisonResults; createdAt: string;
}

export interface ToolExecution {
  id: string; toolName: string; arguments: unknown; result: unknown; status: string;
  latencyMs: number | null; error: string | null;
}
export interface Approval {
  id: string; status: ApprovalStatus; reason: string | null; actionDetails: unknown;
  reviewerComment: string | null; requestedAt: string; reviewedAt: string | null;
  expiresAt: string | null; toolExecution?: ToolExecution;
}

export interface SecurityRule {
  id: string; name: string; description?: string | null; ruleType: RuleType;
  conditions: Record<string, unknown>; action: RuleAction; priority: number; enabled: boolean;
}
export interface PolicyVersion {
  id: string; version: number; status: "DRAFT" | "PUBLISHED" | "ARCHIVED"; rules?: SecurityRule[]; createdAt: string;
}
export interface PolicyAssignment { id: string; targetId: string; targetName: string; enabled: boolean }
export interface Policy {
  id: string; name: string; description?: string | null; status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  versions?: PolicyVersion[]; assignments?: PolicyAssignment[]; createdAt: string;
}

/** Body for adding a rule. Only these two types are enforced by the gateway. */
export type NewRule = {
  name: string; description?: string; action: RuleAction; priority?: number;
} & (
  | { ruleType: "TOOL_PERMISSION"; conditions: { toolName: string; allowed: boolean } }
  | { ruleType: "ARGUMENT_VALIDATION"; conditions: { toolName: string; argument: string; operator: "EQUALS" | "NOT_EQUALS" | "GREATER_THAN" | "LESS_THAN" | "CONTAINS"; value: string | number | boolean } }
);
