#!/usr/bin/env bash
# Creates the four production .env files by asking for each secret.
# Run from the repo root:  bash deploy/setup-env.sh
# Nothing you type is printed back. Re-run any time to change values.
set -euo pipefail
cd "$(dirname "$0")/.."

ask() {  # ask VAR "Prompt" [secret]
  local __v
  if [ "${3:-}" = secret ]; then read -rsp "$2: " __v; echo; else read -rp "$2: " __v; fi
  printf -v "$1" '%s' "$__v"
}

echo "AgentProbe production setup — press Enter to leave optional values blank."
echo
ask DB_URL      "Neon DATABASE_URL (postgresql://...)" secret
[ -n "$DB_URL" ] || { echo "DATABASE_URL is required."; exit 1; }
ask OPENROUTER  "OpenRouter API key (sk-or-...)" secret
ask G_ID        "Google OAuth client ID (optional)"
ask G_SECRET    "Google OAuth client secret (optional)" secret
ask GH_ID       "GitHub OAuth client ID (optional)"
ask GH_SECRET   "GitHub OAuth client secret (optional)" secret
ask DEMO_PW     "Password for the chatbot demo page (optional)" secret
JWT_SECRET=$(openssl rand -hex 32)

umask 077
DOMAIN=https://agentprobe.dbprojects.online

cat > apps/backend/.env <<EOF
NODE_ENV=production
PORT=3000
HOST=127.0.0.1
DATABASE_URL="$DB_URL"
JWT_SECRET=$JWT_SECRET
JWT_EXPIRES_IN=7d
API_BASE_URL=$DOMAIN
FRONTEND_URL=$DOMAIN
GOOGLE_CLIENT_ID=$G_ID
GOOGLE_CLIENT_SECRET=$G_SECRET
GITHUB_CLIENT_ID=$GH_ID
GITHUB_CLIENT_SECRET=$GH_SECRET
OPENROUTER_API_KEY=$OPENROUTER
AGENTPROBE_LLM_MODEL=openai/gpt-4o-mini
GATEWAY_MCP_URL=http://127.0.0.1:4002/mcp
UPSTREAM_MCP_URL=http://127.0.0.1:4001/mcp
EOF

cat > apps/mcp-gateway/.env <<EOF
DATABASE_URL="$DB_URL"
UPSTREAM_MCP_URL=http://127.0.0.1:4001/mcp
APPROVAL_TTL_MINUTES=30
APPROVAL_POLL_MS=5000
APPROVAL_SWEEP_MS=60000
EOF

# Keep the chatbot's workspace/target IDs if the file already has them.
WS=$(grep -s '^AGENTPROBE_WORKSPACE_ID=' apps/chatbot/.env | cut -d= -f2- || true)
TG=$(grep -s '^AGENTPROBE_TARGET_ID=' apps/chatbot/.env | cut -d= -f2- || true)
cat > apps/chatbot/.env <<EOF
PORT=5174
HOST=127.0.0.1
OPENROUTER_API_KEY=$OPENROUTER
CHATBOT_LLM_MODEL=openai/gpt-4o-mini
UPSTREAM_MCP_URL=http://127.0.0.1:4001/mcp
GATEWAY_MCP_URL=http://127.0.0.1:4002/mcp
AGENTPROBE_WORKSPACE_ID=$WS
AGENTPROBE_TARGET_ID=$TG
DEMO_PASSWORD=$DEMO_PW
CHAT_LIMIT_PER_HOUR=60
EOF

cat > packages/db/.env <<EOF
DATABASE_URL="$DB_URL"
EOF

echo
echo "✔ Wrote apps/backend/.env, apps/mcp-gateway/.env, apps/chatbot/.env, packages/db/.env (readable only by you)."
echo "  Next: bash deploy/deploy.sh"
