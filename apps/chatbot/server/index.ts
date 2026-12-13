import "dotenv/config";
import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { z } from "zod";
import { connectTools, runBot } from "./agent.js";
import { MODEL, PROVIDER } from "./llm.js";

// OrderFlow support chatbot: its own server, port and UI. It is the
// "customer's product" in the AgentProbe demo. Protection is one setting:
// send tool calls to the AgentProbe MCP gateway instead of the tools directly.

const PORT = Number(process.env.PORT ?? 5174);
// In production bind to localhost only: nginx is the public entry point.
const HOST = process.env.HOST ?? (process.env.NODE_ENV === "production" ? "127.0.0.1" : "0.0.0.0");
// Optional: protect the public demo with HTTP basic auth (any username).
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "";
// Max chat messages per visitor IP per hour (each one costs LLM tokens).
const CHAT_LIMIT_PER_HOUR = Number(process.env.CHAT_LIMIT_PER_HOUR ?? 60);
const UPSTREAM_MCP_URL = process.env.UPSTREAM_MCP_URL ?? "http://127.0.0.1:4001/mcp";
const GATEWAY_MCP_URL = process.env.GATEWAY_MCP_URL ?? "http://127.0.0.1:4002/mcp";
const WORKSPACE_ID = process.env.AGENTPROBE_WORKSPACE_ID ?? "";
const TARGET_ID = process.env.AGENTPROBE_TARGET_ID ?? "";
const protectionConfigured = Boolean(WORKSPACE_ID && TARGET_ID);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const app = express();
app.set("trust proxy", 1); // behind nginx
app.use(express.json({ limit: "100kb" }));

function samePassword(given: string) {
  const a = Buffer.from(given), b = Buffer.from(DEMO_PASSWORD);
  return a.length === b.length && timingSafeEqual(a, b);
}
if (DEMO_PASSWORD) {
  app.use((req, res, next) => {
    const header = req.headers.authorization ?? "";
    const decoded = header.startsWith("Basic ") ? Buffer.from(header.slice(6), "base64").toString() : "";
    const password = decoded.slice(decoded.indexOf(":") + 1);
    if (decoded && samePassword(password)) return next();
    res.set("WWW-Authenticate", 'Basic realm="OrderFlow demo"').status(401).send("Password required");
  });
}

// Simple in-memory rate limit for /api/chat, per client IP, fixed 1-hour window.
const hits = new Map<string, { count: number; resetAt: number }>();
function rateLimited(ip: string) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || h.resetAt < now) { hits.set(ip, { count: 1, resetAt: now + 3_600_000 }); return false; }
  h.count += 1;
  return h.count > CHAT_LIMIT_PER_HOUR;
}

app.get("/api/config", (_req, res) => {
  res.json({ protectionConfigured, llm: { provider: PROVIDER, model: MODEL } });
});

const chatSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  protected: z.boolean(),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) })).max(20).default([]),
});

app.post("/api/chat", async (req, res) => {
  if (rateLimited(req.ip ?? "unknown")) return res.status(429).json({ error: "Too many messages. Please try again later." });
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid message" });
  const body = parsed.data;

  if (body.protected && !protectionConfigured) {
    return res.status(409).json({
      error: "AgentProbe protection isn't configured. Set AGENTPROBE_WORKSPACE_ID and AGENTPROBE_TARGET_ID in apps/chatbot/.env.",
    });
  }

  const startedAt = Date.now();
  let tools;
  try {
    tools = body.protected
      ? await connectTools(GATEWAY_MCP_URL, { "x-ap-workspace-id": WORKSPACE_ID, "x-ap-target-id": TARGET_ID })
      : await connectTools(UPSTREAM_MCP_URL);
  } catch {
    return res.status(502).json({
      error: body.protected
        ? "Can't reach the AgentProbe gateway (port 4002). Is `pnpm dev` running?"
        : "Can't reach the OrderFlow tool server (port 4001). Is `pnpm dev` running?",
    });
  }

  try {
    const result = await runBot({ history: body.history, message: body.message, tools });
    return res.json({ ...result, protected: body.protected, latencyMs: Date.now() - startedAt });
  } catch (error) {
    console.error("[chatbot] run failed:", error);
    return res.status(502).json({ error: "The assistant is having trouble right now. Please try again." });
  } finally {
    await tools.close().catch(() => {});
  }
});

const server = http.createServer(app);

if (process.env.NODE_ENV === "production") {
  const dist = path.join(root, "dist");
  app.use(express.static(dist));
  app.get(/.*/, (_req, res) => res.sendFile(path.join(dist, "index.html")));
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    root,
    appType: "spa",
    server: { middlewareMode: true, hmr: { server } },
  });
  app.use(vite.middlewares);
}

server.listen(PORT, HOST, () => {
  console.log(`OrderFlow chatbot running on http://${HOST}:${PORT}${DEMO_PASSWORD ? " (password protected)" : ""}`);
  console.log(`  LLM: ${PROVIDER}/${MODEL} | AgentProbe protection ${protectionConfigured ? "available" : "not configured"}`);
});
