# AgentProbe frontend

Vite + React 19 + TypeScript + Tailwind 4 + Motion + Lenis + TanStack Query + Recharts.

- `/` landing page (smooth scroll, scroll-driven sections)
- `/login`, `/signup`, `/auth/callback`
- `/app/*` console: Overview, Targets, Security scans (+ detail and report), Comparisons (gateway OFF vs ON), Approvals, Policies

## Run

```bash
pnpm install                         # from the repo root
pnpm --filter @repo/frontend dev     # http://localhost:5173
```

In dev, Vite proxies `/api` to `http://localhost:3000` (override with `VITE_DEV_API_TARGET`), so the
backend's cookie-based OAuth flow and bearer-token sign-in both work without CORS changes.
The backend's `FRONTEND_URL` should be `http://localhost:5173`.

## Production

Build with `pnpm --filter @repo/frontend build` (output in `dist/`). The API and the frontend should
share an origin so the OAuth cookie (SameSite=Lax) is sent: on Vercel, set the `/api` rewrite
destination in `vercel.json` to your backend host.

## Before you demo

- `src/data/sample.ts` holds **illustrative sample data** for the landing page (clearly labelled "Sample data").
  Replace it with a real recorded comparison and set `isSample` to `false`.
- Policies are read-only here. Only `TOOL_PERMISSION` and `ARGUMENT_VALIDATION` rules are enforced by the gateway.
- There is no Audit page: the backend has an `audit_logs` table but no route to read it yet.
