import { Client } from "@modelcontextprotocol/sdk/client/index.js";

import { StreamableHTTPClientTransport } from
  "@modelcontextprotocol/sdk/client/streamableHttp.js";

export async function createUpstreamClient() {
  const url = process.env.UPSTREAM_MCP_URL;

  if (!url) {
    throw new Error("UPSTREAM_MCP_URL is not configured");
  }

  const client = new Client({
    name: "agentprobe-mcp-gateway",
    version: "1.0.0",
  });

  const transport = new StreamableHTTPClientTransport(
    new URL(url)
  );

  await client.connect(transport);

  return client;
}
