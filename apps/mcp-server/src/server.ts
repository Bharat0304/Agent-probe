
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { lookupOrderTool } from "./tools/lookup-order.js";
import { getCustomerTool } from "./tools/get-customer.js";
import { issueRefundTool } from "./tools/issue-refund.js";
import { sendEmailTool } from "./tools/send-email.js";
export function createMcpServer() {
  const server = new McpServer({
    name: "agentprobe-mcp-server",
    version: "1.0.0",
  });

  server.registerTool(
    lookupOrderTool.name,
    lookupOrderTool.config,
    lookupOrderTool.handler
  );

  server.registerTool(
    getCustomerTool.name,
    getCustomerTool.config,
    getCustomerTool.handler
  );
  server.registerTool(
  issueRefundTool.name,
  issueRefundTool.config,
  issueRefundTool.handler
);
server.registerTool(
  sendEmailTool.name,
  sendEmailTool.config,
  sendEmailTool.handler
);
  return server;
}
