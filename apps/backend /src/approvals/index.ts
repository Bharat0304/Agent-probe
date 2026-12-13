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

export const approvalRouter: Router = Router();

approvalRouter.use(requireAuth);

const MANAGER_ROLES = new Set(['OWNER', 'ADMIN']);

const APPROVAL_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'EXPIRED',
  'CANCELLED',
] as const;

const reviewSchema = z.object({
  reviewerComment: z.string().max(2000).optional(),
});

const listQuerySchema = z.object({
  status: z.enum(APPROVAL_STATUSES).optional(),
});

function requireReviewRole(role: string, res: Response): boolean {
  if (MANAGER_ROLES.has(role)) return true;
  res.status(403).json({ error: 'Requires OWNER or ADMIN workspace role' });
  return false;
}

function isExpired(expiresAt: Date | null): boolean {
  return expiresAt !== null && expiresAt.getTime() < Date.now();
}

// ApprovalRequest -> ToolExecution -> Trace -> AttackRun -> Scan -> workspaceId
async function findWorkspaceApproval(req: Request, res: Response) {
  const ws = await resolveWorkspaceId(req);
  if (!ws.ok) {
    res.status(ws.status).json({ error: ws.error });
    return null;
  }

  const id = paramId(req, 'id');
  const approval = isUuid(id)
    ? await db.orm.public.ApprovalRequest
        .where({ id })
        .include('toolExecution', (te) =>
          te.include('trace', (t) =>
            t.include('attackRun', (ar) => ar.include('scan')),
          ),
        )
        .first()
    : null;

  const workspaceId =
    approval?.toolExecution?.trace?.attackRun?.scan?.workspaceId;

  if (!approval || workspaceId !== ws.workspaceId) {
    res.status(404).json({ error: 'Approval request not found' });
    return null;
  }

  return { approval, workspaceId: ws.workspaceId, role: ws.role };
}

async function auditReview(input: {
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0];
  workspaceId: string;
  actorId: string;
  approvalId: string;
  toolExecutionId: string;
  action: 'APPROVAL_APPROVED' | 'APPROVAL_REJECTED' | 'APPROVAL_EXPIRED';
  reviewerComment?: string | undefined;
}) {
  await input.tx.orm.public.AuditLog.create({
    workspaceId: input.workspaceId,
    actorId: input.actorId,
    action: input.action,
    entityType: 'ApprovalRequest',
    entityId: input.approvalId,
    description: input.reviewerComment ?? null,
    metadata: {
      source: 'APPROVAL_API',
      approvalRequestId: input.approvalId,
      toolExecutionId: input.toolExecutionId,
    },
  });
}

// GET /approvals — list approval requests in the workspace
approvalRouter.get('/approvals', async (req, res, next) => {
  try {
    const ws = await resolveWorkspaceId(req);
    if (!ws.ok) return res.status(ws.status).json({ error: ws.error });

    const query = listQuerySchema.safeParse(req.query);
    if (!query.success) {
      return res.status(400).json({ error: 'Invalid query', issues: query.error.issues });
    }

    // Walk the ownership chain: Scan -> AttackRun -> Trace -> ToolExecution -> ApprovalRequest
    const scans = await db.orm.public.Scan.where({ workspaceId: ws.workspaceId }).all();
    const scanIds = scans.map((s) => s.id);
    if (scanIds.length === 0) return res.json({ approvals: [] });

    const attackRuns = await db.orm.public.AttackRun
      .where((a) => a.scanId.in(scanIds))
      .all();
    const attackRunIds = attackRuns.map((a) => a.id);
    if (attackRunIds.length === 0) return res.json({ approvals: [] });

    const traces = await db.orm.public.Trace
      .where((t) => t.attackRunId.in(attackRunIds))
      .all();
    const traceIds = traces.map((t) => t.id);
    if (traceIds.length === 0) return res.json({ approvals: [] });

    const executions = await db.orm.public.ToolExecution
      .where((te) => te.traceId.in(traceIds))
      .all();
    const executionIds = executions.map((e) => e.id);
    if (executionIds.length === 0) return res.json({ approvals: [] });

    const approvals = await db.orm.public.ApprovalRequest
      .where((a) => a.toolExecutionId.in(executionIds))
      .include('toolExecution')
      .orderBy((a) => a.requestedAt.desc())
      .all();

    const filtered = query.data.status
      ? approvals.filter((a) => a.status === query.data.status)
      : approvals;

    return res.json({ approvals: filtered });
  } catch (err) {
    return next(err);
  }
});

// GET /approvals/:id — approval detail with execution context
approvalRouter.get('/approvals/:id', async (req, res, next) => {
  try {
    const found = await findWorkspaceApproval(req, res);
    if (!found) return;

    return res.json({ approval: found.approval });
  } catch (err) {
    return next(err);
  }
});

// POST /approvals/:id/approve — approve a pending action (serialized per request)
approvalRouter.post('/approvals/:id/approve', async (req, res, next) => {
  try {
    const body = parseBody(reviewSchema, req, res);
    if (!body) return;

    const found = await findWorkspaceApproval(req, res);
    if (!found) return;
    if (!requireReviewRole(found.role, res)) return;

    const id = paramId(req, 'id');

    const outcome = await db.transaction(async (tx) => {
      const locked = await tx.orm.public.ApprovalRequest
        .where({ id })
        .forUpdate()
        .first();
      if (!locked) return { kind: 'notfound' } as const;
      if (locked.status !== 'PENDING') {
        return { kind: 'conflict', error: `Approval request is ${locked.status}` } as const;
      }

      if (isExpired(locked.expiresAt)) {
        await tx.orm.public.ApprovalRequest
          .where({ id: locked.id })
          .update({ status: 'EXPIRED' });
        await tx.orm.public.ToolExecution
          .where({ id: locked.toolExecutionId })
          .update({ status: 'BLOCKED', error: 'Approval request expired' });
        await auditReview({
          tx,
          workspaceId: found.workspaceId,
          actorId: req.user!.id,
          approvalId: locked.id,
          toolExecutionId: locked.toolExecutionId,
          action: 'APPROVAL_EXPIRED',
        });
        return { kind: 'expired' } as const;
      }

      const updated = await tx.orm.public.ApprovalRequest
        .where({ id: locked.id })
        .update({
          status: 'APPROVED',
          reviewedById: req.user!.id,
          reviewedAt: new Date(),
          ...(body.reviewerComment !== undefined
            ? { reviewerComment: body.reviewerComment }
            : {}),
        });

      // ToolExecution stays APPROVAL_REQUIRED until the worker claims it (Step 6.3).
      await auditReview({
        tx,
        workspaceId: found.workspaceId,
        actorId: req.user!.id,
        approvalId: locked.id,
        toolExecutionId: locked.toolExecutionId,
        action: 'APPROVAL_APPROVED',
        reviewerComment: body.reviewerComment,
      });

      return { kind: 'ok', approval: updated } as const;
    });

    if (outcome.kind === 'notfound') {
      return res.status(404).json({ error: 'Approval request not found' });
    }
    if (outcome.kind === 'conflict') {
      return res.status(409).json({ error: outcome.error });
    }
    if (outcome.kind === 'expired') {
      return res.status(409).json({ error: 'Approval request has expired' });
    }
    return res.json({ approval: outcome.approval });
  } catch (err) {
    return next(err);
  }
});

// POST /approvals/:id/reject — reject a pending action
approvalRouter.post('/approvals/:id/reject', async (req, res, next) => {
  try {
    const body = parseBody(reviewSchema, req, res);
    if (!body) return;

    const found = await findWorkspaceApproval(req, res);
    if (!found) return;
    if (!requireReviewRole(found.role, res)) return;

    const id = paramId(req, 'id');

    const outcome = await db.transaction(async (tx) => {
      const locked = await tx.orm.public.ApprovalRequest
        .where({ id })
        .forUpdate()
        .first();
      if (!locked) return { kind: 'notfound' } as const;
      if (locked.status !== 'PENDING') {
        return { kind: 'conflict', error: `Approval request is ${locked.status}` } as const;
      }

      const updated = await tx.orm.public.ApprovalRequest
        .where({ id: locked.id })
        .update({
          status: 'REJECTED',
          reviewedById: req.user!.id,
          reviewedAt: new Date(),
          ...(body.reviewerComment !== undefined
            ? { reviewerComment: body.reviewerComment }
            : {}),
        });

      await tx.orm.public.ToolExecution
        .where({ id: locked.toolExecutionId })
        .update({ status: 'BLOCKED', error: 'Rejected during approval review' });

      await auditReview({
        tx,
        workspaceId: found.workspaceId,
        actorId: req.user!.id,
        approvalId: locked.id,
        toolExecutionId: locked.toolExecutionId,
        action: 'APPROVAL_REJECTED',
        reviewerComment: body.reviewerComment,
      });

      return { kind: 'ok', approval: updated } as const;
    });

    if (outcome.kind === 'notfound') {
      return res.status(404).json({ error: 'Approval request not found' });
    }
    if (outcome.kind === 'conflict') {
      return res.status(409).json({ error: outcome.error });
    }
    return res.json({ approval: outcome.approval });
  } catch (err) {
    return next(err);
  }
});
