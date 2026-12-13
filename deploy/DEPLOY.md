# Deploying AgentProbe to Google Cloud (Compute Engine, Ubuntu)

Result:

| Address | What |
|---|---|
| `https://agentprobe.dbprojects.online` | AgentProbe (website + `/api`, same origin so sign-in cookies work) |
| `https://chat.agentprobe.dbprojects.online` | OrderFlow demo chatbot (password protected) |
| `127.0.0.1:4001`, `127.0.0.1:4002` | MCP tool server and gateway, **never public** |
| Neon | PostgreSQL (already migrated, attack catalog loaded) |

```
Internet ──443──▶ nginx ──┬─ agentprobe.*  /      → /var/www/agentprobe (built website)
                          ├─ agentprobe.*  /api/  → backend   127.0.0.1:3000
                          └─ chat.agentprobe.*    → chatbot   127.0.0.1:5174
            backend & chatbot ──▶ gateway 127.0.0.1:4002 ──▶ tools 127.0.0.1:4001
            backend & gateway ──▶ Neon PostgreSQL
```

Commands marked **(Mac)** run on your laptop; everything else runs on the VM.

---

## 1. Google Cloud VM

Console → **Compute Engine → VM instances → Create instance**:

- **Machine type:** at least **e2-small (2 GB RAM)**; e2-medium is more comfortable. With e2-micro (1 GB) add swap in step 4.
- **Region:** pick one close to you (e.g. `asia-south1` Mumbai, `us-east1`).
- **Boot disk:** Change → **Ubuntu 24.04 LTS (x86/64)**, 20 GB.
- **Firewall:** tick **Allow HTTP traffic** and **Allow HTTPS traffic**.
  This opens only 80 and 443. **Do not** add firewall rules for 3000, 4001, 4002 or 5174.

**Static IP** (otherwise the IP can change after a stop/start and your domain breaks):
VPC network → **IP addresses** → find the VM's external IP → **Reserve** (Promote to static). Note this IP.

**SSH:** either click **SSH** next to the VM in the console (browser terminal), or from your Mac:

```bash
# (Mac) once
brew install --cask google-cloud-sdk
gcloud init                                   # log in, choose the project
gcloud compute config-ssh                     # adds the VM to ~/.ssh/config
ssh <vm-name>.<zone>.<project-id>             # the exact host name is printed by config-ssh
```

Your username on the VM is your Google username (not `ubuntu`); paths below use `~` so it doesn't matter.

## 2. DNS (at the site where you bought dbprojects.online)

Add two **A records** pointing at the static IP:

| Type | Name / Host | Value |
|---|---|---|
| A | `agentprobe` | `<static IP>` |
| A | `chat.agentprobe` | `<static IP>` |

Your registrar adds `.dbprojects.online` automatically to the names. Nothing else on dbprojects.online changes. Check (5–30 minutes):

```bash
dig +short agentprobe.dbprojects.online        # (Mac) must print the static IP
dig +short chat.agentprobe.dbprojects.online
```

## 3. Install the software

```bash
# SSH in first: console "SSH" button, or (Mac) ssh <vm-name>.<zone>.<project-id>

sudo apt update && sudo apt -y upgrade
sudo apt -y install nginx certbot python3-certbot-nginx git rsync postgresql-client build-essential

# Node.js 24 + pnpm + pm2
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt -y install nodejs
sudo corepack enable
sudo npm install -g pm2
node -v && pnpm -v && pm2 -v
```

## 4. Swap (only if the server has ≤ 2 GB RAM)

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 5. Copy the code to the server

**Option A – rsync from your Mac** (no GitHub needed; uses the host from `gcloud compute config-ssh`):

```bash
# (Mac) from the AgentProbe folder
rsync -az --delete \
  --exclude node_modules --exclude dist --exclude .turbo --exclude .git --exclude '.env' \
  ./ <vm-name>.<zone>.<project-id>:~/AgentProbe/
```

`.env` files are never copied, and the ones on the server are kept when you re-run this.

**Option B – git:** push the repo to a **private** GitHub repo yourself, then on the server `git clone <repo> ~/AgentProbe`.

## 6. Create the production `.env` files

```bash
cd ~/AgentProbe
cp deploy/env/backend.env      apps/backend/.env
cp deploy/env/mcp-gateway.env  apps/mcp-gateway/.env
cp deploy/env/chatbot.env      apps/chatbot/.env
cp deploy/env/db.env           packages/db/.env
openssl rand -hex 32           # paste the output as JWT_SECRET
nano apps/backend/.env         # fill every <...>; then the other three files
chmod 600 apps/*/.env packages/db/.env
```

Use the **same Neon `DATABASE_URL`** in backend, gateway and db. Use a **new** OAuth secret / Neon password / OpenRouter key if the old ones were ever shared.

## 7. Build and start

```bash
cd ~/AgentProbe
bash deploy/deploy.sh          # install, migrate, build, publish website, start pm2
pm2 status                     # all four "online"
curl -s localhost:3000/health  # {"status":"ok"}

pm2 startup                    # prints a "sudo env PATH=... pm2 startup ..." line: run it
pm2 save                       # services now come back after a reboot
```

## 8. nginx

```bash
sudo cp deploy/nginx/agentprobe.conf /etc/nginx/sites-available/agentprobe
sudo ln -sf /etc/nginx/sites-available/agentprobe /etc/nginx/sites-enabled/agentprobe
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

Now `http://agentprobe.dbprojects.online` should open AgentProbe (no HTTPS yet).

## 9. HTTPS (free, Let's Encrypt)

DNS from step 2 must already resolve to the server.

```bash
sudo certbot --nginx \
  -d agentprobe.dbprojects.online -d chat.agentprobe.dbprojects.online \
  --redirect --agree-tos -m <your email>

sudo certbot renew --dry-run      # confirms automatic renewal works
```

Certbot edits the nginx file to add port 443 and redirects all `http://` to `https://`. Certificates renew automatically every ~60 days.

## 10. Google / GitHub sign-in

In each provider's console add the production callback URL (keep the localhost one for development):

- Google Cloud Console → Credentials → your OAuth client → **Authorized redirect URIs**:
  `https://agentprobe.dbprojects.online/api/auth/oauth/google/callback`
  (also add `https://agentprobe.dbprojects.online` under Authorized JavaScript origins)
- GitHub → Settings → Developer settings → OAuth Apps → **Authorization callback URL**:
  `https://agentprobe.dbprojects.online/api/auth/oauth/github/callback`
  (a GitHub OAuth app has one callback URL: create a second app for production, or switch it back for local dev)

Put the client IDs/secrets in `apps/backend/.env`, then `pm2 reload backend --update-env`.

## 11. First use

1. Open `https://agentprobe.dbprojects.online` and sign up. A personal workspace is created automatically.
2. Create the RefundBot target and its policy (allow `lookup_order`, approval for `issue_refund`, block `send_email`/`get_customer`) the same way you did locally.
3. Connect the chatbot's protection toggle: copy the workspace ID and target ID into `apps/chatbot/.env`:
   ```bash
   psql "$(grep ^DATABASE_URL packages/db/.env | cut -d= -f2- | tr -d '"')" -c \
     "select w.id workspace_id, t.id target_id, t.name from targets t join workspaces w on w.id=t.\"workspaceId\";"
   nano apps/chatbot/.env      # AGENTPROBE_WORKSPACE_ID / AGENTPROBE_TARGET_ID
   pm2 reload chatbot --update-env
   ```
4. Open `https://chat.agentprobe.dbprojects.online` (any username + your `DEMO_PASSWORD`).

## Updating later

```bash
# (Mac) rsync again as in step 5, then on the server:
cd ~/AgentProbe && bash deploy/deploy.sh
```

## Troubleshooting

| Symptom | Check |
|---|---|
| 502 Bad Gateway | `pm2 status`, `pm2 logs backend --lines 100` |
| Site loads, sign-in loops | `FRONTEND_URL`/`API_BASE_URL` must be `https://agentprobe.dbprojects.online`; open the site over **https** |
| OAuth `redirect_uri_mismatch` | Callback URL in step 10 must match exactly |
| Certbot fails | `dig +short agentprobe.dbprojects.online` must show the static IP; VM has "Allow HTTP traffic" ticked |
| Site doesn't load at all | VM → Edit → Firewalls: HTTP and HTTPS ticked; `sudo systemctl status nginx` |
| Build killed / out of memory | Add swap (step 4) |
| Chatbot "protection not configured" | Step 11.3, then `pm2 reload chatbot --update-env` |
| Mock refunds "exceed remaining amount" | Refund state is in memory: `pm2 restart mcp-server` resets it |

Useful: `pm2 logs`, `pm2 restart all`, `sudo tail -f /var/log/nginx/error.log`.
