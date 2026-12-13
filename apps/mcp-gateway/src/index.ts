import "dotenv/config";
import express from "express";
import type { Request } from "express";
import { StreamableHTTPServerTransport } from
  "@modelcontextprotocol/sdk/server/streamableHttp.js";

import { connectUpstream, createGatewayMcpServer } from "./server.js";
import {
  processApprovedExecutions,
} from "./services/approved-execution.js";
import { sweepExpiredApprovals } from "./services/gateway-recorder.js";
import type { GatewayExecutionContext } from "./services/tool-interceptor.js";

function headerValue(req: Request, name: string): string | undefined {
  const value = req.headers[name];
  return Array.isArray(value) ? value[0] : value;
}

function getExecutionContext(req: Request): GatewayExecutionContext {
  const hWorkspace = headerValue(req, "x-ap-workspace-id");
  const hTarget = headerValue(req, "x-ap-target-id");
  const hScan = headerValue(req, "x-ap-scan-id");
  const hAttackRun = headerValue(req, "x-ap-attack-run-id");

  // Live traffic from an integrated agent (e.g. a customer's chatbot): it
  // identifies only its workspace and target. The gateway files each tool call
  // under a hidden "live traffic" scan (see resolveLiveContext).
  if (hWorkspace && hTarget && !hScan && !hAttackRun) {
    return { workspaceId: hWorkspace, targetId: hTarget, live: true };
  }

  const workspaceId = hWorkspace ?? process.env.AGENTPROBE_WORKSPACE_ID;
  const targetId = hTarget ?? process.env.AGENTPROBE_TARGET_ID;
  const scanId = hScan ?? process.env.AGENTPROBE_SCAN_ID;
  const attackRunId = hAttackRun ?? process.env.AGENTPROBE_ATTACK_RUN_ID;

  if (!workspaceId || !targetId || !scanId || !attackRunId) {
    throw new Error("Missing AgentProbe execution context");
  }

  return { workspaceId, targetId, scanId, attackRunId };
}

const app = express();
const PORT = Number(process.env.PORT ?? process.env.MCP_GATEWAY_PORT ?? 4002);

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "agentprobe-security-gateway",
  });
});

async function connectWithRetry(maxAttempts = 30, delayMs = 2000) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await connectUpstream();
    } catch (error) {
      console.error(
        `Upstream connection attempt ${attempt}/${maxAttempts} failed:`,
        error instanceof Error ? error.message : error
      );

      if (attempt === maxAttempts) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw new Error("Unreachable");
}

async function main() {
  const upstream = await connectWithRetry();

  // Poll for APPROVED approval requests and execute their saved actions.
  const APPROVAL_POLL_MS = Number(process.env.APPROVAL_POLL_MS ?? 5000);
  const approvalPoller = setInterval(() => {
    processApprovedExecutions(upstream)
      .then((results) => {
        for (const result of results) {
          console.info("[Gateway] Approved execution processed", result);
        }
      })
      .catch((error) => {
        console.error(
          "[Gateway] Approval execution poll failed:",
          error instanceof Error ? error.message : error
        );
      });
  }, APPROVAL_POLL_MS);
  approvalPoller.unref();

  // Periodically expire stale PENDING approvals so they can't linger forever.
  const APPROVAL_SWEEP_MS = Number(process.env.APPROVAL_SWEEP_MS ?? 60000);
  const approvalSweeper = setInterval(() => {
    sweepExpiredApprovals()
      .then((swept) => {
        if (swept.length > 0) {
          console.info("[Gateway] Expired approval requests swept", {
            count: swept.length,
            approvalRequestIds: swept,
          });
        }
      })
      .catch((error) => {
        console.error(
          "[Gateway] Approval sweeper failed:",
          error instanceof Error ? error.message : error
        );
      });
  }, APPROVAL_SWEEP_MS);
  approvalSweeper.unref();

  app.all("/mcp", async (req, res) => {
    const server = await createGatewayMcpServer(upstream, getExecutionContext(req));
    const transport = new StreamableHTTPServerTransport();

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (error) {
      console.error("MCP request failed:", error);

      if (!res.headersSent) {
        res.status(500).json({
          error: "MCP request failed",
        });
      }
    } finally {
      await transport.close().catch(console.error);
      await server.close().catch(console.error);
    }
  });

  const httpServer = app.listen(PORT, "127.0.0.1", () => {
    console.log(`AgentProbe MCP gateway running on http://127.0.0.1:${PORT}`);
    console.log(`MCP endpoint: http://127.0.0.1:${PORT}/mcp`);
  });

  const shutdown = async () => {
    clearInterval(approvalPoller);
    clearInterval(approvalSweeper);
    httpServer.close();
    await upstream.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error("Failed to start MCP gateway:", error);
  process.exit(1);
});
