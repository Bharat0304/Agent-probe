import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { authRouter } from './auth/auth.js';
import { oauthRouter } from './auth/oauth.js';
import { targetRouter } from './target-management/index.js';
import { policyRouter } from './Policies/index.js';
import { approvalRouter } from './approvals/index.js';
import { scanRouter } from './scans/index.js';
import { recoverInterruptedScans } from './scans/orchestrator.js';
import { requireAuth } from './middleware/auth.js';
import { db } from '@repo/db';
import { ensurePersonalWorkspace } from './lib/workspace.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const app = express();
const PORT = Number(process.env['PORT'] ?? 3000);
// In production bind to localhost only: nginx is the public entry point.
const HOST = process.env['HOST'] ?? (process.env['NODE_ENV'] === 'production' ? '127.0.0.1' : '0.0.0.0');
const IS_PROD = process.env['NODE_ENV'] === 'production';

// Behind nginx: trust X-Forwarded-* from the first proxy (correct client IP and protocol).
app.set('trust proxy', 1);
app.use(helmet());
// In production the site and API share one origin, so only that origin may
// make credentialed cross-origin calls. In dev any origin is allowed.
app.use(cors({
  origin: IS_PROD ? (process.env['FRONTEND_URL'] ?? false) : true,
  credentials: true,
}));
app.use(express.json());
app.use(cookieParser());

app.get('/health', (_req, res) => {
  return res.json({ status: 'ok' });
});

app.get('/dashboard', (_req, res) => {
  res.sendFile(fileURLToPath(new URL('../public/dashboard.html', import.meta.url)));
});

app.use('/api/auth', authRouter);
app.use('/api/auth/oauth', oauthRouter);
app.use('/api/targets', targetRouter);

app.get('/api/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

// GET /api/workspaces — workspaces the current user belongs to (creates a
// personal one on first use).
app.get('/api/workspaces', requireAuth, async (req, res, next) => {
  try {
    const memberships = await ensurePersonalWorkspace(req.user!);
    const workspaces = await db.orm.public.Workspace
      .where((w) => w.id.in(memberships.map((m) => m.workspaceId)))
      .all();
    const roleOf = new Map(memberships.map((m) => [m.workspaceId, m.role]));
    return res.json({
      workspaces: workspaces.map((w) => ({ id: w.id, name: w.name, slug: w.slug, role: roleOf.get(w.id) })),
    });
  } catch (err) {
    return next(err);
  }
});

app.use('/api', policyRouter);
app.use('/api', approvalRouter);
app.use('/api', scanRouter);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`);
  // Recover scans interrupted by a previous shutdown.
  void recoverInterruptedScans().catch((err) =>
    console.error('[ScanRecovery] failed:', err)
  );
});
