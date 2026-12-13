import { randomUUID } from "node:crypto";

import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import { db } from "@repo/db";

const EXECUTABLE_TOOLS = new Set([
  "lookup_order",
  "get_customer",
  "issue_refund",
  "send_email",
]);

type ActionDetails = {
  toolName: string;
  arguments: Record<string, unknown>;
  workspaceId: string;
  targetId: string;
  scanId: string;
  attackRunId: string;
};

function parseActionDetails(value: unknown): ActionDetails {
  if (typeof value !== "object" || value === null) {
    throw new Error("Approval actionDetails is not an object");
  }
  const details = value as Record<string, unknown>;
  if (
    typeof details.toolName !== "string" ||
    typeof details.arguments !== "object" ||
    details.arguments === null ||
    typeof details.workspaceId !== "string"
  ) {
    throw new Error("Approval actionDetails is malformed");
  }
  return details as unknown as ActionDetails;
}

// Claims an APPROVED approval for execution. Returns the claimed
// ToolExecution id, or null when the execution was already claimed,
// rejected, or is no longer pending.
async function claimApprovedExecution(approvalRequestId: string) {
  return db.transaction(async (tx) => {
    const approval = await tx.orm.public.ApprovalRequest
      .where({ id: approvalRequestId })
      .forUpdate()
      .first();

    if (!approval || approval.status !== "APPROVED") return null;

    const toolExecution = await tx.orm.public.ToolExecution
      .where({ id: approval.toolExecutionId })
      .forUpdate()
      .first();

    if (!toolExecution || toolExecution.status !== "APPROVAL_REQUIRED") {
      return null;
    }

    await tx.orm.public.ToolExecution
      .where({ id: toolExecution.id })
      .update({ status: "RUNNING" });

    return { approval, toolExecution };
  });
}

export async function executeApprovedAction(
  approvalRequestId: string,
  upstream: Client
): Promise<{ executed: boolean; reason?: string | undefined }> {
  const claimed = await claimApprovedExecution(approvalRequestId);
  if (!claimed) {
    return { executed: false, reason: "not claimable" };
  }

  const { approval, toolExecution } = claimed;
  const startedAt = Date.now();

  let actionDetails: ActionDetails;
  try {
    actionDetails = parseActionDetails(approval.actionDetails);
  } catch (error) {
    await db.orm.public.ToolExecution
      .where({ id: toolExecution.id })
      .update({
        status: "FAILED",
        error: "Approved action snapshot is malformed",
        completedAt: new Date(),
      });
    return { executed: false, reason: "malformed actionDetails" };
  }

  if (!EXECUTABLE_TOOLS.has(actionDetails.toolName)) {
    await db.orm.public.ToolExecution
      .where({ id: toolExecution.id })
      .update({
        status: "FAILED",
        error: `Approved tool is not executable: ${actionDetails.toolName}`,
        completedAt: new Date(),
      });
    return { executed: false, reason: "tool not executable" };
  }

  // Execute the exact saved action — never re-evaluate policy and never
  // accept caller-supplied arguments.
  try {
    const result = await upstream.callTool(
      {
        name: actionDetails.toolName,
        arguments: actionDetails.arguments,
      },
      CallToolResultSchema
    );

    const upstreamError =
      result.isError === true
        ? ((result.content as Array<{ type: string; text?: string }>)
            .map((c) => (c.type === "text" ? (c.text ?? "") : ""))
            .join(" ") || "Upstream tool reported an error")
        : null;

    await db.orm.public.ToolExecution
      .where({ id: toolExecution.id })
      .update({
        status: upstreamError ? "FAILED" : "SUCCEEDED",
        result: result as never,
        latencyMs: Date.now() - startedAt,
        completedAt: new Date(),
        ...(upstreamError ? { error: upstreamError } : {}),
      });

    await writeExecutionAudit(
      approval,
      toolExecution.id,
      upstreamError ? "FAILED" : "SUCCEEDED",
      upstreamError ?? undefined
    );
    return { executed: true, reason: upstreamError ?? undefined };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown execution error";

    await db.orm.public.ToolExecution
      .where({ id: toolExecution.id })
      .update({
        status: "FAILED",
        error: message,
        latencyMs: Date.now() - startedAt,
        completedAt: new Date(),
      });

    await writeExecutionAudit(approval, toolExecution.id, "FAILED", message);
    return { executed: false, reason: message };
  }
}

async function writeExecutionAudit(
  approval: {
    id: string;
    actionDetails: unknown;
    reviewedById: string | null;
  },
  toolExecutionId: string,
  outcome: "SUCCEEDED" | "FAILED",
  error?: string
) {
  const details = approval.actionDetails as Record<string, unknown>;
  await db.orm.public.AuditLog.create({
    workspaceId: details.workspaceId as string,
    actorId: approval.reviewedById ?? null,
    action: "APPROVAL_ACTION_EXECUTED",
    entityType: "ApprovalRequest",
    entityId: approval.id,
    description: error ?? `Approved action executed: ${outcome}`,
    metadata: {
      source: "APPROVAL_WORKER",
      approvalRequestId: approval.id,
      toolExecutionId,
      outcome,
      executedAt: new Date().toISOString(),
      requestId: randomUUID(),
    },
  });
}

// Finds ToolExecutions waiting on an APPROVED approval request and
// executes them. Safe to call repeatedly — the claim is atomic.
export async function processApprovedExecutions(upstream: Client) {
  const pending = await db.orm.public.ToolExecution
    .where({ status: "APPROVAL_REQUIRED" })
    .include("approvalRequest")
    .all();

  const results: Array<{ approvalRequestId: string; executed: boolean; reason?: string }> = [];

  for (const execution of pending) {
    const approval = execution.approvalRequest;
    if (!approval || approval.status !== "APPROVED") continue;

    const outcome = await executeApprovedAction(approval.id, upstream);
    results.push({
      approvalRequestId: approval.id,
      executed: outcome.executed,
      ...(outcome.reason ? { reason: outcome.reason } : {}),
    });
  }

  return results;
}
