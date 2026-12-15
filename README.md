# AgentProbe

**Attack AI agents. Enforce security. Measure what gets prevented.**

> **Nebula9.ai internship assignment**

AgentProbe tests AI agents that use tools (refunds, emails, customer lookups). It **attacks** the agent, puts a **security gateway** between the agent and its tools, and **shows how many attacks get stopped** with the gateway OFF versus ON.

---

## Live demo

| | Link |
|---|---|
| **Demo video** | [Watch on Google Drive](https://drive.google.com/file/d/1yyZLK-nzIJBqPTTQoxPGzVUnXuu-AWWN/view?usp=sharing) |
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

1. **Add an agent** to test (a "target"). Pick one of three kinds:
   - the built-in **RefundBot** (a support bot that can issue refunds),
   - **your own prompt**: write a system prompt (and an optional secret word it must never say); AgentProbe runs it, with or without the sandbox tools,
   - **any chatbot with an HTTP API**: OpenAI-compatible (OpenAI, OpenRouter, Groq, …), simple `{message} → {reply}`, or **custom JSON**: you give the request body template (with `{{message}}`), where the reply is (e.g. `data.answer`), and any extra headers. **Test connection** sends one "Hello" before you save, so you know it works. Only test bots you own or have permission to test.
2. **Write rules** in the console, e.g. *"lookups are fine"*, *"refunds need a human"*, *"block refunds over 1000"*. Publish the policy and switch it on for a target.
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

## Known limitations and future improvements

This version is scoped to one realistic use case: a customer-support agent with **a focused set of 4 tools** (order lookup, customer lookup, refunds, email). That's enough to show every security path end to end. Here is where it goes next:

| Area | Current scope | Next improvement |
|---|---|---|
| Agent tools | One support agent with 4 tools on a sandbox tool server, so attacks never touch real money or email | Connect to real tool servers; read each agent's tool list automatically |
| What scans attack | RefundBot, an agent built from your own prompt, or any chatbot with a JSON HTTP API. External endpoints get the prompt attacks only, because their tools don't run through AgentProbe | Browser mode (Playwright) for bots that only exist as a chat widget on a web page; let external agents route their tool calls through the gateway |
| Multi-turn attacks | Each attack is one message, so bots that need a session or login handshake first aren't supported | Session setup step and multi-turn attack scripts |
| Endpoint API keys and custom headers | Stored in the database as plain text and never sent back to the browser | Encrypt at rest with a key held outside the database |
| Gateway access | Runs privately on the server for the demo agents | Public endpoint with per-workspace API keys, so any MCP-based agent can route through it |
| Rule types | Tool permission and argument checks are enforced; other rule types are blocked by default (safe side) | Enforce rate-limit, data-protection and prompt-injection rules |
| Policy editing | Tool-permission and argument rules can be written, published and assigned in the console (owners and admins) | Editing for the other rule types, once the gateway enforces them |
| Chat experience | The full reply appears at once | Streaming replies with a stop button |
| Output checking | The agent's tool-call JSON is parsed and checked by the tools | A Zod schema for every agent reply |
| Consistency | Each attack runs once per scan; AI answers can vary | Run each attack several times and report how consistent the results are |
| Judging | Fixed checks on what actually happened | Add an AI judge alongside, for reworded leaks |
| Testing | Tested by hand and with dev scripts | Automated tests for the gateway and approvals |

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
