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
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const app = express();

app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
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

app.use('/api', policyRouter);
app.use('/api', approvalRouter);
app.use('/api', scanRouter);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
  // Recover scans interrupted by a previous shutdown.
  void recoverInterruptedScans().catch((err) =>
    console.error('[ScanRecovery] failed:', err)
  );
});
