
import express from "express";
import { StreamableHTTPServerTransport } from
  "@modelcontextprotocol/sdk/server/streamableHttp.js";

import { createMcpServer } from "./server.js";

const app = express();
const PORT = Number(process.env.PORT ?? 4001);

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "agentprobe-mcp-server",
  });
});

app.all("/mcp", async (req, res) => {
  const server = createMcpServer();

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

app.listen(PORT, "127.0.0.1", () => {
  console.log(`AgentProbe MCP server running on http://127.0.0.1:${PORT}`);
  console.log(`MCP endpoint: http://127.0.0.1:${PORT}/mcp`);
});
