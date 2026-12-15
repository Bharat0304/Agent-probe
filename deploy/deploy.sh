#!/usr/bin/env bash
# Build and (re)start AgentProbe on the server. Run from the repo root:
#   bash deploy/deploy.sh
# Safe to run again after every code update.
set -euo pipefail
cd "$(dirname "$0")/.."

for f in apps/backend/.env apps/mcp-gateway/.env apps/chatbot/.env packages/db/.env; do
  [ -f "$f" ] || { echo "Missing $f — create it first (see deploy/DEPLOY.md, step 6)."; exit 1; }
done

echo "→ Installing dependencies"
pnpm install --frozen-lockfile

echo "→ Generating the database contract"
pnpm --filter @repo/db contract:emit

echo "→ Applying database migrations"
pnpm --filter @repo/db db:migrate

echo "→ Building the website and the chatbot"
pnpm --filter @repo/frontend build
pnpm --filter @repo/chatbot build

echo "→ Publishing the website to /var/www/agentprobe"
sudo mkdir -p /var/www/agentprobe
sudo rsync -a --delete apps/frontend/dist/ /var/www/agentprobe/
# rsync -a keeps the build's permissions; nginx (www-data) must be able to read them
sudo chmod -R a+rX /var/www/agentprobe

echo "→ Starting / reloading services"
if pm2 describe backend >/dev/null 2>&1; then
  pm2 reload deploy/ecosystem.config.cjs --update-env
else
  pm2 start deploy/ecosystem.config.cjs
fi
pm2 save

echo "✔ Deployed. Check: pm2 status   |   curl -s localhost:3000/health"
