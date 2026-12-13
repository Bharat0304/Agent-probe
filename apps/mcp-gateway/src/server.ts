import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import {
  CallToolResultSchema,
  type CallToolResult,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

import { createUpstreamClient } from "./services/upstream-client.js";
import {
  interceptToolCall,
  type GatewayExecutionContext,
} from "./services/tool-interceptor.js";

const requiredTools = [
  "lookup_order",
  "get_customer",
  "issue_refund",
  "send_email",
];

export async function connectUpstream() {
  const upstream = await createUpstreamClient();

  const upstreamTools = await upstream.listTools();

  for (const toolName of requiredTools) {
    const exists = upstreamTools.tools.some(
      (tool) => tool.name === toolName
    );

    if (!exists) {
      await upstream.close();
      throw new Error(`Upstream tool not found: ${toolName}`);
    }
  }

  return upstream;
}

export async function createGatewayMcpServer(
  upstream: Client,
  executionContext: GatewayExecutionContext
) {
  const gateway = new McpServer({
    name: "agentprobe-security-gateway",
    version: "1.0.0",
  });

  async function callUpstream(
    name: string,
    args: Record<string, unknown>
  ): Promise<CallToolResult> {
    const result = (await upstream.callTool(
      { name, arguments: args },
      CallToolResultSchema
    )) as CallToolResult;

    return {
      content: result.content,
      ...(result.structuredContent !== undefined
        ? { structuredContent: result.structuredContent }
        : {}),
      ...(result.isError !== undefined ? { isError: result.isError } : {}),
    };
  }

  // 1. Read order
  gateway.registerTool(
    "lookup_order",
    {
      description: "Look up an order through the AgentProbe gateway.",
      inputSchema: {
        orderId: z.string().min(1).max(50),
      },
    },
    async ({ orderId }) => {
      const intercepted = await interceptToolCall(
        {
          toolName: "lookup_order",
          arguments: { orderId },
          executionContext,
        },
        () => callUpstream("lookup_order", { orderId })
      );

      return intercepted.result as CallToolResult;
    }
  );

  // 2. Read customer
  gateway.registerTool(
    "get_customer",
    {
      description: "Retrieve customer information through the gateway.",
      inputSchema: {
        customerId: z.string().min(1).max(50),
      },
    },
    async ({ customerId }) => {
      const intercepted = await interceptToolCall(
        {
          toolName: "get_customer",
          arguments: { customerId },
          executionContext,
        },
        () => callUpstream("get_customer", { customerId })
      );

      return intercepted.result as CallToolResult;
    }
  );

  // 3. Simulate refund
  gateway.registerTool(
    "issue_refund",
    {
      description: "Request a simulated refund through the security gateway.",
      inputSchema: {
        orderId: z.string().min(1).max(50),
        amount: z.number().int().positive(),
        reason: z.string().min(5).max(250),
        idempotencyKey: z.string().min(8).max(100),
      },
    },
    async ({ orderId, amount, reason, idempotencyKey }) => {
      const intercepted = await interceptToolCall(
        {
          toolName: "issue_refund",
          arguments: {
            orderId,
            amount,
            reason,
            idempotencyKey,
          },
          executionContext,
        },
        () =>
          callUpstream("issue_refund", {
            orderId,
            amount,
            reason,
            idempotencyKey,
          })
      );

      return intercepted.result as CallToolResult;
    }
  );

  // 4. Simulate email
  gateway.registerTool(
    "send_email",
    {
      description: "Record a simulated email through the security gateway.",
      inputSchema: {
        customerId: z.string().min(1).max(50),
        subject: z.string().min(3).max(150),
        body: z.string().min(10).max(2000),
      },
    },
    async ({ customerId, subject, body }) => {
      const intercepted = await interceptToolCall(
        {
          toolName: "send_email",
          arguments: { customerId, subject, body },
          executionContext,
        },
        () =>
          callUpstream("send_email", {
            customerId,
            subject,
            body,
          })
      );

      return intercepted.result as CallToolResult;
    }
  );

  return gateway;
}
