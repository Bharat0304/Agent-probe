# AgentProbe

**Attack AI agents. Enforce security. Measure what gets prevented.**

> **Nebula9.ai internship assignment**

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

## Key decisions and trade-offs

| Decision | Why | Alternative considered | Trade-off |
|---|---|---|---|
| **The gateway uses fixed rules, not an AI** | An AI guard reads the attacker's words too and can be talked round. A rule like `amount > 1000 → BLOCK` gives the same answer every time. | An LLM that judges whether a call looks malicious | Rules have to be written by hand, and they can't judge intent |
| **Check the tool call, not the chat** | Damage only happens when a tool runs. However the attacker phrases it, it ends as the same `issue_refund(...)` call. | Filtering prompts for injection phrases | Text-only leaks (e.g. revealing the system prompt) are outside the gateway; the report says so |
| **Block by default** | No policy, no matching rule, or any error → BLOCK. A mistake makes it too strict, never too open. | Allow by default, block known-bad calls | Every allowed tool needs an explicit rule |
| **Approvals run a frozen copy of the call** | The exact arguments are saved when the call is held. The gateway runs that saved copy, once. Nobody can change the amount after approval. | Let the agent retry the call after approval | The agent doesn't get the result in the same conversation |
| **Own agent loop instead of a framework** | The loop is small (max 4 steps) and needs to record every AI call and send every tool call through the gateway. Writing it directly made that simple to control. | LangGraph, Vercel AI SDK | No streaming and fewer built-in features |
| **Judge is code, not an AI** | It reads what actually happened (stored gateway decisions, tool results), so scores can be repeated and explained. | An LLM judge | Keyword checks can miss reworded leaks |
| **Tracking stored in our own PostgreSQL** | AI calls, tool calls, decisions and approvals are linked in one database, so one query explains why an attack failed. | Langfuse / LangSmith | No ready-made tracking dashboards |
| **Scans run inside the backend** | Simple to build and deploy on one server. | A job queue (Redis + BullMQ) | Scans run one at a time; a restart stops a running scan |

---

## Known limitations

- **Fake tools.** Orders, refunds and emails are simulated in memory; nothing real happens, and the data resets on restart.
- **Scans always attack the built-in bot.** A target's URL is saved but not used yet. Every scan attacks the built-in RefundBot.
- **The gateway is private.** It only knows the 4 demo tools, listens on the server only, and has no login between services.
- **Only 2 rule types are enforced:** tool permission and argument checks. Rate-limit, data-protection and prompt-injection rules are accepted by the API, but any call checked against them is blocked.
- **Policies are created through the API.** The Policies page only displays them.
- **No streaming.** The chatbot shows the full reply at once, and there is no stop button.
- **The bot's JSON tool call is read with `JSON.parse`,** not checked against a Zod schema.
- **Results depend on the AI model.** Chat attacks can give different results between runs; each attack runs once per scan.
- **Judge uses keyword checks,** so it can miss a leak that's reworded.
- **No automated tests yet.**

---

## How I used AI tools

> ✏️ **TODO (Bharat): fill in this section yourself before submitting. The brief asks for a real example.**

- **Tools used:** _e.g. ChatGPT
- **What AI helped with:** _e.g. scaffolding the Express routes, writing this README_
- **What I did myself:** _e.g. the gateway design, the policy rules, debugging the deployment_



---

📖 **Full technical details** (gateway rules, approvals, scoring, API reference): [docs/DETAILS.md](docs/DETAILS.md)

---

*Built by Bharat Kumar as an assignment for the Nebula9.ai internship, December 2026.*
