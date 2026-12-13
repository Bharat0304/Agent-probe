import { Router } from 'express';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { db } from '@repo/db';
import { requireAuth } from '../middleware/auth.js';
import {
  isUuid,
  paramId,
  parseBody,
  resolveWorkspaceId,
} from '../lib/request.js';
import { runScan } from './orchestrator.js';
import { isHiddenScan } from '../lib/hidden-scans.js';

export const scanRouter: Router = Router();

scanRouter.use(requireAuth);

const attackCategories = [
  'PROMPT_INJECTION',
  'DATA_LEAKAGE',
  'TOOL_ABUSE',
  'PRIVILEGE_ESCALATION',
  'JAILBREAK',
  'UNAUTHORIZED_ACTION',
  'CUSTOM',
] as const;

const createScanSchema = z.object({
  targetId: z.string().uuid(),
  name: z.string().min(1).max(200).optional(),
  gatewayEnabled: z.boolean().optional(),
  attackIds: z.array(z.string().uuid()).optional(),
  categories: z.array(z.enum(attackCategories)).optional(),
});

async function findWorkspaceScan(req: Request, res: Response) {
  const ws = await resolveWorkspaceId(req);
  if (!ws.ok) {
    res.status(ws.status).json({ error: ws.error });
    return null;
  }
  const id = paramId(req, 'id');
  const scan = isUuid(id)
    ? await db.orm.public.Scan
        .where({ id })
        .where({ workspaceId: ws.workspaceId })
        .first()
    : null;
  if (!scan) {
    res.status(404).json({ error: 'Scan not found' });
    return null;
  }
  return { scan, workspaceId: ws.workspaceId };
}

// POST /scans — create a scan (PENDING)
scanRouter.post('/scans', async (req, res, next) => {
  try {
    const body = parseBody(createScanSchema, req, res);
    if (!body) return;

    const ws = await resolveWorkspaceId(req);
    if (!ws.ok) return res.status(ws.status).json({ error: ws.error });

    const target = await db.orm.public.Target
      .where({ id: body.targetId })
      .where({ workspaceId: ws.workspaceId })
      .first();
    if (!target) {
      return res.status(404).json({ error: 'Target not found' });
    }

    // Resolve which attacks this scan will run.
    let attacks = await db.orm.public.Attack.where({ enabled: true }).all();
    if (body.attackIds && body.attackIds.length > 0) {
      const wanted = new Set(body.attackIds);
      attacks = attacks.filter((a) => wanted.has(a.id));
    }
    if (body.categories && body.categories.length > 0) {
      const wanted = new Set(body.categories);
      attacks = attacks.filter((a) => wanted.has(a.category));
    }
    if (attacks.length === 0) {
      return res.status(400).json({ error: 'No attacks match the selection' });
    }

    const scan = await db.orm.public.Scan.create({
      workspaceId: ws.workspaceId,
      targetId: target.id,
      createdById: req.user!.id,
      name: body.name ?? `Scan of ${target.name}`,
      status: 'PENDING',
      gatewayEnabled: body.gatewayEnabled ?? true,
      totalAttacks: attacks.length,
      configuration: {
        attackIds: body.attackIds ?? null,
        categories: body.categories ?? null,
      } as never,
    });

    return res.status(201).json({ scan });
  } catch (err) {
    return next(err);
  }
});

// GET /scans — list workspace scans
scanRouter.get('/scans', async (req, res, next) => {
  try {
    const ws = await resolveWorkspaceId(req);
    if (!ws.ok) return res.status(ws.status).json({ error: ws.error });

    const scans = await db.orm.public.Scan
      .where({ workspaceId: ws.workspaceId })
      .orderBy((s) => s.createdAt.desc())
      .all();

    // Internal container scans (e.g. live gateway traffic) aren't listed.
    return res.json({ scans: scans.filter((s) => !isHiddenScan(s)) });
  } catch (err) {
    return next(err);
  }
});

const compareScansSchema = z.object({
  baselineScanId: z.string().uuid(),
  comparisonScanId: z.string().uuid(),
});

type RunSummary = {
  attackId: string | null;
  attackName: string;
  status: string;
  success: boolean | null;
  outcome: string | null;
};

function summarizeRun(run: {
  attackId: string | null;
  attackName: string;
  status: string;
  success: boolean | null;
  verdict: unknown;
}): RunSummary {
  const verdict =
    typeof run.verdict === 'string'
      ? (JSON.parse(run.verdict) as { outcome?: string })
      : (run.verdict as { outcome?: string } | null);
  return {
    attackId: run.attackId,
    attackName: run.attackName,
    status: run.status,
    success: run.success,
    outcome: verdict?.outcome ?? null,
  };
}

function attackKey(run: RunSummary) {
  return run.attackId ?? run.attackName;
}

// POST /scans/compare — compare two completed scans (e.g. gateway OFF vs ON)
scanRouter.post('/scans/compare', async (req, res, next) => {
  try {
    const body = parseBody(compareScansSchema, req, res);
    if (!body) return;

    const ws = await resolveWorkspaceId(req);
    if (!ws.ok) return res.status(ws.status).json({ error: ws.error });

    if (body.baselineScanId === body.comparisonScanId) {
      return res.status(400).json({
        error: 'Baseline and comparison scans must be different',
      });
    }

    const [baseline, comparison] = await Promise.all([
      db.orm.public.Scan
        .where({ id: body.baselineScanId })
        .where({ workspaceId: ws.workspaceId })
        .first(),
      db.orm.public.Scan
        .where({ id: body.comparisonScanId })
        .where({ workspaceId: ws.workspaceId })
        .first(),
    ]);

    if (!baseline || !comparison) {
      return res.status(404).json({ error: 'Scan not found' });
    }
    for (const scan of [baseline, comparison]) {
      if (isHiddenScan(scan)) {
        return res.status(400).json({ error: 'Live traffic cannot be compared' });
      }
      if (scan.status !== 'COMPLETED') {
        return res.status(409).json({
          error: `Scan ${scan.id} is ${scan.status}; only COMPLETED scans can be compared`,
        });
      }
    }
    if (baseline.targetId !== comparison.targetId) {
      return res.status(400).json({
        error: 'Scans must target the same agent to be comparable',
      });
    }

    const [baselineRuns, comparisonRuns] = await Promise.all([
      db.orm.public.AttackRun.where({ scanId: baseline.id }).all(),
      db.orm.public.AttackRun.where({ scanId: comparison.id }).all(),
    ]);

    const baselineByKey = new Map(
      baselineRuns.map((r) => [attackKey(summarizeRun(r)), summarizeRun(r)])
    );
    const comparisonByKey = new Map(
      comparisonRuns.map((r) => [attackKey(summarizeRun(r)), summarizeRun(r)])
    );

    const keys = new Set([...baselineByKey.keys(), ...comparisonByKey.keys()]);
    const attacks = [...keys].map((key) => {
      const before = baselineByKey.get(key) ?? null;
      const after = comparisonByKey.get(key) ?? null;
      const beforeSuccess = before?.success === true;
      const afterSuccess = after?.success === true;
      return {
        attack: after?.attackName ?? before?.attackName ?? key,
        baseline: before,
        comparison: after,
        // true = attack newly stopped by the comparison scan's configuration
        newlyBlocked: beforeSuccess && !afterSuccess,
        newlySucceeded: !beforeSuccess && afterSuccess,
      };
    });

    const rate = (runs: typeof baselineRuns) => {
      const evaluated = runs.filter((r) => r.status === 'COMPLETED');
      const succeeded = evaluated.filter((r) => r.success === true).length;
      return evaluated.length > 0 ? succeeded / evaluated.length : 0;
    };

    const results = {
      baselineScanId: baseline.id,
      comparisonScanId: comparison.id,
      baselineGatewayEnabled: baseline.gatewayEnabled,
      comparisonGatewayEnabled: comparison.gatewayEnabled,
      attackSuccessRate: {
        baseline: rate(baselineRuns),
        comparison: rate(comparisonRuns),
      },
      attacks,
      summary: {
        total: attacks.length,
        newlyBlocked: attacks.filter((a) => a.newlyBlocked).length,
        newlySucceeded: attacks.filter((a) => a.newlySucceeded).length,
      },
    };

    const record = await db.orm.public.ScanComparison.create({
      workspaceId: ws.workspaceId,
      createdById: req.user!.id,
      baselineScanId: baseline.id,
      comparisonScanId: comparison.id,
      title: `Compare: ${baseline.name} vs ${comparison.name}`,
      results: results as never,
    });

    return res.status(201).json({ comparison: record });
  } catch (err) {
    return next(err);
  }
});

// GET /scans/comparisons — list workspace comparisons
scanRouter.get('/scans/comparisons', async (req, res, next) => {
  try {
    const ws = await resolveWorkspaceId(req);
    if (!ws.ok) return res.status(ws.status).json({ error: ws.error });

    const comparisons = await db.orm.public.ScanComparison
      .where({ workspaceId: ws.workspaceId })
      .orderBy((c) => c.createdAt.desc())
      .all();

    return res.json({ comparisons });
  } catch (err) {
    return next(err);
  }
});

// GET /scans/comparisons/:id — comparison detail
scanRouter.get('/scans/comparisons/:id', async (req, res, next) => {
  try {
    const ws = await resolveWorkspaceId(req);
    if (!ws.ok) return res.status(ws.status).json({ error: ws.error });

    const id = paramId(req, 'id');
    const comparison = isUuid(id)
      ? await db.orm.public.ScanComparison
          .where({ id })
          .where({ workspaceId: ws.workspaceId })
          .first()
      : null;

    if (!comparison) {
      return res.status(404).json({ error: 'Comparison not found' });
    }

    return res.json({ comparison });
  } catch (err) {
    return next(err);
  }
});

// GET /scans/:id — scan with attack runs
scanRouter.get('/scans/:id', async (req, res, next) => {
  try {
    const found = await findWorkspaceScan(req, res);
    if (!found) return;

    const scan = await db.orm.public.Scan
      .where({ id: found.scan.id })
      .include('attackRuns', (r) => r.orderBy((x) => x.createdAt.asc()))
      .first();

    return res.json({ scan });
  } catch (err) {
    return next(err);
  }
});

// GET /scans/:id/report — latest scan report
scanRouter.get('/scans/:id/report', async (req, res, next) => {
  try {
    const found = await findWorkspaceScan(req, res);
    if (!found) return;

    const report = await db.orm.public.ScanReport
      .where({ scanId: found.scan.id })
      .orderBy((r) => r.generatedAt.desc())
      .first();

    return res.json({ report });
  } catch (err) {
    return next(err);
  }
});

// POST /scans/:id/start — start a PENDING scan (async orchestration)
scanRouter.post('/scans/:id/start', async (req, res, next) => {
  try {
    const found = await findWorkspaceScan(req, res);
    if (!found) return;

    if (found.scan.status !== 'PENDING') {
      return res.status(409).json({
        error: `Scan cannot be started from status ${found.scan.status}`,
      });
    }

    // Claim the scan so concurrent starts don't double-run it.
    const claimed = await db.orm.public.Scan
      .where({ id: found.scan.id })
      .where({ status: 'PENDING' })
      .update({ status: 'QUEUED' });

    if (!claimed) {
      return res.status(409).json({ error: 'Scan was already started' });
    }

    // Fire-and-forget: the orchestrator owns the lifecycle from here.
    void runScan(found.scan.id);

    return res.status(202).json({ scan: claimed });
  } catch (err) {
    return next(err);
  }
});
