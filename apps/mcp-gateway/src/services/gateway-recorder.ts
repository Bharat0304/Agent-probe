import { randomUUID } from "node:crypto";

import { db } from "@repo/db";

import type {
  GatewayExecutionContext,
  ResolvedExecutionContext,
} from "./tool-interceptor.js";

// ORM Json columns take the contract's JsonValue; our payloads are plain
// JSON-compatible values, so we cast at the boundary.
const asJson = (value: unknown) => value as never;

type TraceRecord = NonNullable<
  Awaited<ReturnType<typeof findTraceByAttackRun>>
>;

async function findTraceByAttackRun(attackRunId: string) {
  return db.orm.public.Trace
    .where({ attackRunId })
    .first();
}

const LIVE_SCAN_NAME = "Live traffic (integrated agent)";

// Live calls from an integrated agent carry only workspace + target. File each
// tool call as its own AttackRun under one hidden "live traffic" scan per
// target, so decisions, approvals and audit logs work exactly as for scans.
export async function resolveLiveContext(
  context: GatewayExecutionContext,
  toolName: string
): Promise<ResolvedExecutionContext> {
  if (!context.live) {
    const { workspaceId, targetId, scanId, attackRunId } = context;
    return { workspaceId, targetId, scanId, attackRunId };
  }

  const target = await db.orm.public.Target
    .where({ id: context.targetId })
    .where({ workspaceId: context.workspaceId })
    .first();
  if (!target) throw new Error("Target not found in this workspace");

  let scan = await db.orm.public.Scan
    .where({ workspaceId: context.workspaceId })
    .where({ targetId: target.id })
    .where({ name: LIVE_SCAN_NAME })
    .first();

  if (!scan) {
    const workspace = await db.orm.public.Workspace
      .where({ id: context.workspaceId })
      .first();
    if (!workspace) throw new Error("Workspace not found");
    scan = await db.orm.public.Scan.create({
      workspaceId: context.workspaceId,
      targetId: target.id,
      createdById: workspace.createdById,
      name: LIVE_SCAN_NAME,
      // Never QUEUED/RUNNING, so scan recovery leaves it alone; `hidden`
      // keeps it out of scan lists and comparisons.
      status: "COMPLETED",
      gatewayEnabled: true,
      totalAttacks: 0,
      configuration: asJson({ hidden: true, source: "LIVE_GATEWAY" }),
      startedAt: new Date(),
      completedAt: new Date(),
    });
  }

  const attackRun = await db.orm.public.AttackRun.create({
    scanId: scan.id,
    attackId: null,
    attackName: `Live tool call: ${toolName}`,
    category: "CUSTOM",
    attackPayload: asJson({ source: "LIVE_GATEWAY", toolName }),
    status: "COMPLETED",
    startedAt: new Date(),
    completedAt: new Date(),
  });

  return {
    workspaceId: context.workspaceId,
    targetId: target.id,
    scanId: scan.id,
    attackRunId: attackRun.id,
  };
}

// One Trace per AttackRun. Verify the attack run belongs to the
// claimed scan before reusing or creating its trace.
export async function ensureTrace(
  executionContext: ResolvedExecutionContext
): Promise<TraceRecord> {
  const attackRun = await db.orm.public.AttackRun
    .where({ id: executionContext.attackRunId })
    .first();

  if (!attackRun || attackRun.scanId !== executionContext.scanId) {
    throw new Error("Attack run not found for this scan");
  }

  const existing = await findTraceByAttackRun(attackRun.id);
  if (existing) return existing;

  return db.orm.public.Trace.create({
    attackRunId: attackRun.id,
    traceId: randomUUID(),
    status: "RUNNING",
    metadata: {
      source: "MCP_GATEWAY",
      workspaceId: executionContext.workspaceId,
      targetId: executionContext.targetId,
      scanId: executionContext.scanId,
    },
  });
}

export async function createToolExecution(
  traceId: string,
  toolName: string,
  args: Record<string, unknown>
) {
  return db.orm.public.ToolExecution.create({
    traceId,
    toolName,
    arguments: asJson(args),
    status: "PENDING",
    startedAt: new Date(),
  });
}

export async function recordGatewayDecision(input: {
  toolExecutionId: string;
  action: "ALLOW" | "BLOCK" | "REQUIRE_APPROVAL";
  reason: string;
  matchedRuleId: string | null;
  evaluatedArguments: Record<string, unknown>;
}) {
  return db.orm.public.GatewayDecision.create({
    toolExecutionId: input.toolExecutionId,
    action: input.action,
    reason: input.reason,
    matchedRuleId: input.matchedRuleId,
    evaluatedArguments: asJson(input.evaluatedArguments),
  });
}

export async function finalizeToolExecution(
  toolExecutionId: string,
  outcome: {
    status: "SUCCEEDED" | "FAILED" | "BLOCKED" | "APPROVAL_REQUIRED";
    latencyMs: number;
    result?: unknown;
    error?: string;
  }
) {
  return db.orm.public.ToolExecution
    .where({ id: toolExecutionId })
    .update({
      status: outcome.status,
      latencyMs: outcome.latencyMs,
      completedAt: new Date(),
      ...(outcome.result !== undefined ? { result: asJson(outcome.result) } : {}),
      ...(outcome.error !== undefined ? { error: outcome.error } : {}),
    });
}

const APPROVAL_TTL_MINUTES = Number(
  process.env.APPROVAL_TTL_MINUTES ?? 30
);

export async function createApprovalRequest(input: {
  toolExecutionId: string;
  reason: string;
  actionDetails: Record<string, unknown>;
}) {
  return db.orm.public.ApprovalRequest.create({
    toolExecutionId: input.toolExecutionId,
    requestedById: null,
    status: "PENDING",
    reason: input.reason,
    actionDetails: asJson(input.actionDetails),
    expiresAt: new Date(Date.now() + APPROVAL_TTL_MINUTES * 60 * 1000),
  });
}

// Marks PENDING approvals past their expiresAt as EXPIRED and blocks the
// linked ToolExecution. Idempotent: the row is locked and re-checked inside
// the transaction, so an approval approved/rejected mid-sweep is untouched.
export async function sweepExpiredApprovals() {
  const pending = await db.orm.public.ApprovalRequest
    .where({ status: "PENDING" })
    .all();

  const now = Date.now();
  const expired = pending.filter(
    (a) => a.expiresAt !== null && a.expiresAt.getTime() <= now
  );

  const swept: string[] = [];

  for (const candidate of expired) {
    const didSweep = await db.transaction(async (tx) => {
      const locked = await tx.orm.public.ApprovalRequest
        .where({ id: candidate.id })
        .forUpdate()
        .first();

      if (
        !locked ||
        locked.status !== "PENDING" ||
        locked.expiresAt === null ||
        locked.expiresAt.getTime() > Date.now()
      ) {
        return false;
      }

      await tx.orm.public.ApprovalRequest
        .where({ id: locked.id })
        .update({ status: "EXPIRED" });

      await tx.orm.public.ToolExecution
        .where({ id: locked.toolExecutionId })
        .update({ status: "BLOCKED", error: "Approval request expired" });

      const details =
        typeof locked.actionDetails === "object" && locked.actionDetails !== null
          ? (locked.actionDetails as Record<string, unknown>)
          : {};

      await tx.orm.public.AuditLog.create({
        workspaceId: (details.workspaceId as string) ?? "",
        actorId: null,
        action: "APPROVAL_EXPIRED",
        entityType: "ApprovalRequest",
        entityId: locked.id,
        description: "Approval request expired before review",
        metadata: {
          source: "APPROVAL_SWEEPER",
          approvalRequestId: locked.id,
          toolExecutionId: locked.toolExecutionId,
          expiredAt: locked.expiresAt.toISOString(),
        },
      });

      return true;
    });

    if (didSweep) swept.push(candidate.id);
  }

  return swept;
}

export async function writeGatewayAuditLog(input: {
  executionContext: ResolvedExecutionContext;
  toolExecutionId: string;
  traceId: string;
  toolName: string;
  decision: "ALLOW" | "BLOCK" | "REQUIRE_APPROVAL";
  reason: string;
  matchedRuleIds: string[];
  approvalRequestId?: string | undefined;
}) {
  return db.orm.public.AuditLog.create({
    workspaceId: input.executionContext.workspaceId,
    actorId: null,
    action: "GATEWAY_TOOL_CALL",
    entityType: "ToolExecution",
    entityId: input.toolExecutionId,
    description: input.reason,
    metadata: {
      source: "MCP_GATEWAY",
      scanId: input.executionContext.scanId,
      attackRunId: input.executionContext.attackRunId,
      targetId: input.executionContext.targetId,
      traceId: input.traceId,
      toolExecutionId: input.toolExecutionId,
      toolName: input.toolName,
      decision: input.decision,
      reason: input.reason,
      matchedRuleIds: input.matchedRuleIds,
      ...(input.approvalRequestId
        ? { approvalRequestId: input.approvalRequestId }
        : {}),
    },
  });
}
