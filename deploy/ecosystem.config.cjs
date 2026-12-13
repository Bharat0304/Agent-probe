// PM2 process file: keeps the four Node services running and restarts them
// on crash or reboot. Each service reads its own apps/<name>/.env.
//
//   pm2 start deploy/ecosystem.config.cjs     # first time
//   pm2 reload deploy/ecosystem.config.cjs    # after an update
//   pm2 logs                                  # follow logs
//
// Only nginx is public. Every service here listens on 127.0.0.1.
const path = require("node:path");
const root = path.resolve(__dirname, "..");

const service = (name, dir, env = {}) => ({
  name,
  cwd: path.join(root, dir),
  script: "pnpm",
  args: "start",
  interpreter: "none",
  env: { NODE_ENV: "production", ...env },
  max_memory_restart: "600M",
  restart_delay: 2000,
  time: true,
});

module.exports = {
  apps: [
    service("mcp-server", "apps/mcp-server", { PORT: "4001" }),
    service("mcp-gateway", "apps/mcp-gateway", { PORT: "4002" }),
    service("backend", "apps/backend", { PORT: "3000", HOST: "127.0.0.1" }),
    service("chatbot", "apps/chatbot", { PORT: "5174", HOST: "127.0.0.1" }),
  ],
};
