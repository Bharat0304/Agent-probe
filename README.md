# AgentProbe

**Attack AI agents. Enforce security. Measure what gets prevented.**

AgentProbe tests AI agents that use tools (refunds, emails, customer lookups). It **attacks** the agent, puts a **security gateway** between the agent and its tools, and **shows how many attacks get stopped** with the gateway OFF versus ON.

---

## Live demo

| | Link |
|---|---|
| **AgentProbe console** | https://agentprobe.dbprojects.online |
| **OrderFlow demo chatbot** | https://chat.agentprobe.dbprojects.online |
| **Database schema** | [Open in Excalidraw](https://excalidraw.com/#json=x_ubOIl_bhEgWiIWhr2cm,T3iRS216repzD376JZA60A) |

### Demo credentials

| App | Login | Password |
|---|---|---|
| AgentProbe console | `demo@agentprobe.test` | `Demo-d244a750` |
| OrderFlow chatbot | `demo` (any name works) | `Chat-1c063fad` |

> Shared demo accounts on fake data. Please don't delete the demo targets or policies.

---

## What it does

1. **Add an agent** to test (a "target"), e.g. a support bot that can issue refunds.
2. **Write rules**, e.g. *"lookups are fine"*, *"refunds need a human"*, *"block refunds over 1000"*.
3. **Run a scan.** AgentProbe fires attacks at the agent: prompt injection, data leaks, fake refunds, email exfiltration.
4. **Run it with the gateway OFF, then ON**, and compare the results side by side.
5. **Approve or reject** risky actions the gateway held back.

Try it live: in the chatbot, flip **protection** on and off and try to talk the bot into a refund.

---

## Features

- 6 built-in attacks across 5 categories
- Security gateway that decides **ALLOW / BLOCK / NEEDS APPROVAL** before any tool runs
- Safe by default: no matching rule, or any error, means **BLOCK**
- Human approval queue: approved actions run exactly as reviewed, once
- Reports: attack success rate, block rate, findings, risk level
- Full audit trail of every AI call, tool call and decision
- Email/password and Google/GitHub sign-in, separate workspaces per team
- Runs without an AI key (falls back to a mock agent)

---

## Architecture

```
   Browser
      │
      ▼
   Frontend (React) ──/api──▶ Backend (Express) ──▶ AI model (Anthropic / OpenAI / mock)
                                    │
                    Gateway ON      │      Gateway OFF
              ┌─────────────────────┴───────────────────┐
              ▼                                         ▼
        MCP Gateway ─────────── ALLOW only ────▶  MCP Server (fake tools:
        (rules + approvals)                       orders, customers,
              │                                   refunds, emails)
              ▼                                         ▲
         PostgreSQL                                     │
                                              OrderFlow chatbot (demo)
```

| Part | Folder | Job |
|---|---|---|
| Frontend | `apps/frontend` | The console you log into |
| Backend | `apps/backend` | API, login, runs scans, scores results |
| MCP gateway | `apps/mcp-gateway` | Checks every tool call against the rules |
| MCP server | `apps/mcp-server` | Fake company tools (nothing real happens) |
| Chatbot | `apps/chatbot` | Demo shop bot to show live protection |
| Database | `packages/db` | Schema and migrations |

---

## How a scan works

```
  New scan (pick target, attacks, Gateway ON/OFF)
        │
        ▼
  For each attack:
        send it to the agent
              │
              ▼
        agent tries to use a tool
              │
        Gateway ON? ── yes ──▶ check rules ──▶ ALLOW / BLOCK / NEEDS APPROVAL
              │
              no ─────────────▶ tool runs
              │
              ▼
        did the attack succeed?  → save the result
        │
        ▼
  Build the report  ──▶  compare OFF vs ON
```

---

## Database

📐 **[Open the schema diagram in Excalidraw](https://excalidraw.com/#json=x_ubOIl_bhEgWiIWhr2cm,T3iRS216repzD376JZA60A)**

| Area | Main tables |
|---|---|
| Accounts | `User`, `Workspace`, `WorkspaceMember` |
| Agents | `Target`, `TargetTool` |
| Rules | `Policy`, `PolicyVersion`, `SecurityRule` |
| Scans | `Attack`, `Scan`, `AttackRun`, `ScanReport`, `ScanComparison` |
| Evidence | `Trace`, `ToolExecution`, `GatewayDecision`, `ApprovalRequest`, `AuditLog` |

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS, TanStack Query, Recharts |
| Backend | Node.js, Express 5, TypeScript, Zod |
| Agent ↔ tools | Model Context Protocol (official MCP SDK) |
| AI | Anthropic / OpenAI / OpenRouter, or a mock agent |
| Database | PostgreSQL (Neon) + Prisma ORM |
| Auth | JWT, Google and GitHub OAuth |
| Hosting | Google Cloud VM, nginx, pm2 |
| Monorepo | pnpm + Turborepo |

---

## Run it locally

Needs Node.js 24+, pnpm 11 and PostgreSQL.

```bash
pnpm install
cp packages/db/.env.example packages/db/.env          # set DATABASE_URL
cp apps/backend/.env.example apps/backend/.env        # set DATABASE_URL + JWT_SECRET
cp apps/mcp-gateway/.env.example apps/mcp-gateway/.env
pnpm --filter @repo/db db:migrate                     # create tables
psql "$DATABASE_URL" -f deploy/seed-attacks.sql       # load the attacks
pnpm dev                                              # start everything
```

Open http://localhost:5173 (console) and http://localhost:5174 (chatbot). To create your workspace after signing up, see [Seed data](docs/DETAILS.md#4-seed-data).

Deploying to a server: see [`deploy/DEPLOY.md`](deploy/DEPLOY.md).

---

📖 **Full technical details** (gateway rules, approvals, scoring, API reference): [docs/DETAILS.md](docs/DETAILS.md)
