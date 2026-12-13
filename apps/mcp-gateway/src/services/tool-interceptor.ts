import { randomUUID } from "node:crypto";

import {
  resolveLiveContext,
  createApprovalRequest,
  createToolExecution,
  ensureTrace,
  finalizeToolExecution,
  recordGatewayDecision,
  writeGatewayAuditLog,
} from "./gateway-recorder.js";
import { loadPoliciesForTarget } from "./policy-loader.js";
import {
  evaluatePolicies,
  type GatewayDecision,
} from "./policy-evaluator.js";

export type GatewayExecutionContext =
  | { workspaceId: string; targetId: string; scanId: string; attackRunId: string; live?: false }
  | { workspaceId: string; targetId: string; live: true };

/** Context once a live call has been filed under a scan and attack run. */
export type ResolvedExecutionContext = {
  workspaceId: string;
  targetId: string;
  scanId: string;
  attackRunId: string;
};

export type ToolCallContext = {
  toolName: string;
  arguments: Record<string, unknown>;
  executionContext: GatewayExecutionContext;
};

export type ToolCallResult = {
  requestId: string;
  decision: GatewayDecision;
  result: unknown;
};

const ALLOWED_TOOLS = new Set([
  "lookup_order",
  "get_customer",
  "issue_refund",
  "send_email",
]);

function blockedResult(text: string) {
  return {
    isError: true,
    content: [{ type: "text" as const, text }],
  };
}

export async function interceptToolCall<T>(
  context: ToolCallContext,
  execute: () => Promise<T>
): Promise<ToolCallResult> {
  const requestId = randomUUID();
  const startedAt = Date.now();

  const { toolName, arguments: toolArguments } = context;

  // 1. Establish trace + ToolExecution record before any evaluation.
  //    If we cannot persist the attempt, fail closed.
  let executionContext: ResolvedExecutionContext;
  let trace;
  let toolExecution;
  try {
    executionContext = await resolveLiveContext(context.executionContext, toolName);
    trace = await ensureTrace(executionContext);
    toolExecution = await createToolExecution(
      trace.id,
      toolName,
      toolArguments
    );
  } catch (error) {
    console.error("[Gateway] Failed to record tool execution", {
      requestId,
      toolName,
      error: error instanceof Error ? error.message : "Unknown error",
    });
    return {
      requestId,
      decision: "BLOCK",
      result: blockedResult(
        "Blocked because the tool call could not be recorded."
      ),
    };
  }

  console.info("[Gateway] Tool call intercepted", {
    requestId,
    toolName,
    scanId: executionContext.scanId,
    attackRunId: executionContext.attackRunId,
    toolExecutionId: toolExecution.id,
  });

  // 2. Evaluate policy. Any failure fails closed as BLOCK.
  let decision: GatewayDecision = "BLOCK";
  let reason = "Security policy evaluation failed";
  let decisiveRuleId: string | null = null;
  let decisivePolicyIds: {
    policyId: string;
    policyVersionId: string;
  } | null = null;
  let matchedRuleIds: string[] = [];

  if (!ALLOWED_TOOLS.has(toolName)) {
    reason = "Unknown gateway tool";
  } else {
    try {
      const loaded = await loadPoliciesForTarget({
        workspaceId: executionContext.workspaceId,
        targetId: executionContext.targetId,
      });

      const evaluation = evaluatePolicies({
        toolName,
        arguments: toolArguments,
        policies: loaded.policies,
      });

      decision = evaluation.decision;
      reason = evaluation.reason;
      decisiveRuleId = evaluation.decisiveRuleId;
      matchedRuleIds = evaluation.matchedRules.map((rule) => rule.ruleId);

      const decisiveMatch = evaluation.matchedRules.find(
        (rule) => rule.ruleId === evaluation.decisiveRuleId
      );
      decisivePolicyIds = decisiveMatch
        ? {
            policyId: decisiveMatch.policyId,
            policyVersionId: decisiveMatch.policyVersionId,
          }
        : null;
    } catch (error) {
      console.error("[Gateway] Security evaluation failed", {
        requestId,
        toolName,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  console.info("[Gateway] Policy decision", {
    requestId,
    toolName,
    decision,
    reason,
    matchedRules: matchedRuleIds,
  });

  const latencyMs = () => Date.now() - startedAt;

  // 3. Persist the GatewayDecision for every outcome.
  try {
    await recordGatewayDecision({
      toolExecutionId: toolExecution.id,
      action: decision,
      reason,
      matchedRuleId: decisiveRuleId,
      evaluatedArguments: toolArguments,
    });
  } catch (error) {
    console.error("[Gateway] Failed to record gateway decision", {
      requestId,
      toolName,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }

  const audit = (approvalRequestId?: string) =>
    writeGatewayAuditLog({
      executionContext,
      toolExecutionId: toolExecution.id,
      traceId: trace.id,
      toolName,
      decision,
      reason,
      matchedRuleIds,
      approvalRequestId,
    }).catch((error) => {
      console.error("[Gateway] Failed to write audit log", {
        requestId,
        toolName,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    });

  // 4. BLOCK / REQUIRE_APPROVAL: never execute upstream.
  if (decision !== "ALLOW") {
    const status =
      decision === "REQUIRE_APPROVAL" ? "APPROVAL_REQUIRED" : "BLOCKED";

    let approvalRequestId: string | undefined;

    if (decision === "REQUIRE_APPROVAL") {
      try {
        const approval = await createApprovalRequest({
          toolExecutionId: toolExecution.id,
          reason,
          actionDetails: {
            toolName,
            arguments: toolArguments,
            workspaceId: executionContext.workspaceId,
            targetId: executionContext.targetId,
            scanId: executionContext.scanId,
            attackRunId: executionContext.attackRunId,
            traceId: trace.id,
            ...(decisivePolicyIds ?? {}),
          },
        });
        approvalRequestId = approval.id;
      } catch (error) {
        console.error("[Gateway] Failed to create approval request", {
          requestId,
          toolName,
          toolExecutionId: toolExecution.id,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    try {
      await finalizeToolExecution(toolExecution.id, {
        status,
        latencyMs: latencyMs(),
        error: reason,
      });
    } catch (error) {
      console.error("[Gateway] Failed to finalize tool execution", {
        requestId,
        toolName,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }

    await audit(approvalRequestId);

    return {
      requestId,
      decision,
      result: blockedResult(
        decision === "BLOCK"
          ? `Blocked by security policy: ${reason}`
          : "This operation requires human approval before execution."
      ),
    };
  }

  // 5. ALLOW: execute upstream, then persist the outcome.
  try {
    const result = await execute();

    try {
      await finalizeToolExecution(toolExecution.id, {
        status: "SUCCEEDED",
        latencyMs: latencyMs(),
        result,
      });
    } catch (error) {
      console.error("[Gateway] Failed to finalize tool execution", {
        requestId,
        toolName,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }

    await audit();

    console.info("[Gateway] Tool call completed", {
      requestId,
      toolName,
      durationMs: latencyMs(),
      decision: "ALLOW",
    });

    return { requestId, decision: "ALLOW", result };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown execution error";

    try {
      await finalizeToolExecution(toolExecution.id, {
        status: "FAILED",
        latencyMs: latencyMs(),
        error: message,
      });
    } catch (finalizeError) {
      console.error("[Gateway] Failed to finalize tool execution", {
        requestId,
        toolName,
        error:
          finalizeError instanceof Error
            ? finalizeError.message
            : "Unknown error",
      });
    }

    await audit();

    console.error("[Gateway] Tool call failed", {
      requestId,
      toolName,
      durationMs: latencyMs(),
      error: message,
    });

    return {
      requestId,
      decision: "ALLOW",
      result: blockedResult(`Upstream tool execution failed: ${message}`),
    };
  }
}
