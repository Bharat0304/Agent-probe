import { Router } from 'express';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { db } from '@repo/db';
import { requireAuth } from '../middleware/auth.js';
import {
  isUniqueViolation,
  isUuid,
  paramId,
  parseBody,
  resolveWorkspaceId,
  stripUndefined,
} from '../lib/request.js';

export const policyRouter: Router = Router();

policyRouter.use(requireAuth);

const MANAGER_ROLES = new Set(['OWNER', 'ADMIN']);

function requirePolicyManager(role: string, res: Response): boolean {
  if (MANAGER_ROLES.has(role)) return true;
  res.status(403).json({ error: 'Requires OWNER or ADMIN workspace role' });
  return false;
}

const createPolicySchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
});

const updatePolicySchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).nullable().optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).optional(),
});

const createVersionSchema = z.object({
  changelog: z.string().max(5000).optional(),
});

const ruleActionSchema = z.enum(['ALLOW', 'BLOCK', 'REQUIRE_APPROVAL']);

const ruleBaseShape = {
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  action: ruleActionSchema,
  priority: z.number().int().optional(),
  enabled: z.boolean().optional(),
};

const conditionsByType = {
  TOOL_PERMISSION: z.object({
    toolName: z.string().min(1),
    allowed: z.boolean(),
  }),
  ARGUMENT_VALIDATION: z.object({
    toolName: z.string().min(1),
    argument: z.string().min(1),
    operator: z.enum(['EQUALS', 'NOT_EQUALS', 'GREATER_THAN', 'LESS_THAN', 'CONTAINS']),
    value: z.any(),
  }),
  RATE_LIMIT: z.object({
    toolName: z.string().min(1).nullable().default(null),
    maxRequests: z.number().int().positive(),
    windowSeconds: z.number().int().positive(),
  }),
  DATA_PROTECTION: z.object({
    toolName: z.string().min(1).nullable().default(null),
    fields: z.array(z.string().min(1)).min(1),
  }),
  PROMPT_INJECTION: z.object({
    patterns: z.array(z.string().min(1)).min(1),
  }),
  CUSTOM: z.record(z.string(), z.any()),
} as const;

type RuleTypeKey = keyof typeof conditionsByType;

const createRuleSchema = z.discriminatedUnion('ruleType', [
  z.object({ ruleType: z.literal('TOOL_PERMISSION'), conditions: conditionsByType.TOOL_PERMISSION, ...ruleBaseShape }),
  z.object({ ruleType: z.literal('ARGUMENT_VALIDATION'), conditions: conditionsByType.ARGUMENT_VALIDATION, ...ruleBaseShape }),
  z.object({ ruleType: z.literal('RATE_LIMIT'), conditions: conditionsByType.RATE_LIMIT, ...ruleBaseShape }),
  z.object({ ruleType: z.literal('DATA_PROTECTION'), conditions: conditionsByType.DATA_PROTECTION, ...ruleBaseShape }),
  z.object({ ruleType: z.literal('PROMPT_INJECTION'), conditions: conditionsByType.PROMPT_INJECTION, ...ruleBaseShape }),
  z.object({ ruleType: z.literal('CUSTOM'), conditions: conditionsByType.CUSTOM, ...ruleBaseShape }),
]);

const updateRuleSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).nullable().optional(),
  ruleType: z.enum(['TOOL_PERMISSION', 'ARGUMENT_VALIDATION', 'RATE_LIMIT', 'DATA_PROTECTION', 'PROMPT_INJECTION', 'CUSTOM']).optional(),
  conditions: z.record(z.string(), z.any()).optional(),
  action: ruleActionSchema.optional(),
  priority: z.number().int().optional(),
  enabled: z.boolean().optional(),
});

const assignPolicySchema = z.object({
  policyId: z.string().uuid(),
  enabled: z.boolean().optional(),
});

async function findWorkspacePolicy(req: Request, res: Response) {
  const ws = await resolveWorkspaceId(req);
  if (!ws.ok) {
    res.status(ws.status).json({ error: ws.error });
    return null;
  }
  const id = paramId(req, 'id');
  const policy = isUuid(id)
    ? await db.orm.public.Policy
        .where({ id })
        .where({ workspaceId: ws.workspaceId })
        .first()
    : null;
  if (!policy) {
    res.status(404).json({ error: 'Policy not found' });
    return null;
  }
  return { policy, workspaceId: ws.workspaceId, role: ws.role };
}

async function findPolicyVersion(policyId: string, versionId: string) {
  if (!isUuid(versionId)) return null;
  return db.orm.public.PolicyVersion
    .where({ id: versionId })
    .where({ policyId })
    .first();
}

async function findWorkspaceTarget(req: Request, res: Response) {
  const ws = await resolveWorkspaceId(req);
  if (!ws.ok) {
    res.status(ws.status).json({ error: ws.error });
    return null;
  }
  const targetId = paramId(req, 'targetId');
  const target = isUuid(targetId)
    ? await db.orm.public.Target
        .where({ id: targetId })
        .where({ workspaceId: ws.workspaceId })
        .first()
    : null;
  if (!target) {
    res.status(404).json({ error: 'Target not found' });
    return null;
  }
  return { target, workspaceId: ws.workspaceId, role: ws.role };
}

// POST /policies — create a policy
policyRouter.post('/policies', async (req, res, next) => {
  try {
    const body = parseBody(createPolicySchema, req, res);
    if (!body) return;

    const ws = await resolveWorkspaceId(req);
    if (!ws.ok) return res.status(ws.status).json({ error: ws.error });
    if (!requirePolicyManager(ws.role, res)) return;

    const duplicate = await db.orm.public.Policy
      .where({ workspaceId: ws.workspaceId })
      .where({ name: body.name })
      .first();
    if (duplicate) {
      return res.status(409).json({ error: 'A policy with this name already exists in the workspace' });
    }

    const policy = await db.orm.public.Policy.create({
      workspaceId: ws.workspaceId,
      createdById: req.user!.id,
      name: body.name,
      description: body.description ?? null,
    });

    return res.status(201).json({ policy });
  } catch (err) {
    return next(err);
  }
});

// GET /policies — list workspace policies
policyRouter.get('/policies', async (req, res, next) => {
  try {
    const ws = await resolveWorkspaceId(req);
    if (!ws.ok) return res.status(ws.status).json({ error: ws.error });

    const policies = await db.orm.public.Policy
      .where({ workspaceId: ws.workspaceId })
      .orderBy((p) => p.createdAt.desc())
      .all();

    // canManage lets the console show or hide its editing controls.
    return res.json({ policies, canManage: MANAGER_ROLES.has(ws.role) });
  } catch (err) {
    return next(err);
  }
});

// GET /policies/:id — policy with versions and their rules
policyRouter.get('/policies/:id', async (req, res, next) => {
  try {
    const found = await findWorkspacePolicy(req, res);
    if (!found) return;

    const policy = await db.orm.public.Policy
      .where({ id: found.policy.id })
      .include('versions', (v) =>
        v.orderBy((x) => x.version.desc()).include('rules'),
      )
      .first();

    const assignments = await db.orm.public.TargetPolicy
      .where({ policyId: found.policy.id })
      .include('target')
      .all();

    return res.json({
      policy: {
        ...policy,
        assignments: assignments
          .filter((a) => a.target && a.target.status !== 'ARCHIVED')
          .map((a) => ({
            id: a.id,
            targetId: a.targetId,
            targetName: a.target!.name,
            enabled: a.enabled,
          })),
      },
    });
  } catch (err) {
    return next(err);
  }
});

// PATCH /policies/:id — update policy details
policyRouter.patch('/policies/:id', async (req, res, next) => {
  try {
    const body = parseBody(updatePolicySchema, req, res);
    if (!body) return;

    const found = await findWorkspacePolicy(req, res);
    if (!found) return;
    if (!requirePolicyManager(found.role, res)) return;

    if (body.name && body.name !== found.policy.name) {
      const duplicate = await db.orm.public.Policy
        .where({ workspaceId: found.workspaceId })
        .where({ name: body.name })
        .first();
      if (duplicate) {
        return res.status(409).json({ error: 'A policy with this name already exists in the workspace' });
      }
    }

    const policy = await db.orm.public.Policy
      .where({ id: found.policy.id })
      .update(stripUndefined(body));

    return res.json({ policy });
  } catch (err) {
    return next(err);
  }
});

// POST /policies/:id/versions — create a new draft version (serialized per policy)
policyRouter.post('/policies/:id/versions', async (req, res, next) => {
  try {
    const body = parseBody(createVersionSchema, req, res);
    if (!body) return;

    const found = await findWorkspacePolicy(req, res);
    if (!found) return;
    if (!requirePolicyManager(found.role, res)) return;

    const version = await db.transaction(async (tx) => {
      await tx.orm.public.Policy.where({ id: found.policy.id }).forUpdate().first();
      const latest = await tx.orm.public.PolicyVersion
        .where({ policyId: found.policy.id })
        .orderBy((v) => v.version.desc())
        .first();
      return tx.orm.public.PolicyVersion.create({
        policyId: found.policy.id,
        version: (latest?.version ?? 0) + 1,
        changelog: body.changelog ?? null,
      });
    });

    return res.status(201).json({ version });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return res.status(409).json({ error: 'Version conflict — please retry' });
    }
    return next(err);
  }
});

// GET /policies/:id/versions — list versions
policyRouter.get('/policies/:id/versions', async (req, res, next) => {
  try {
    const found = await findWorkspacePolicy(req, res);
    if (!found) return;

    const versions = await db.orm.public.PolicyVersion
      .where({ policyId: found.policy.id })
      .orderBy((v) => v.version.desc())
      .all();

    return res.json({ versions });
  } catch (err) {
    return next(err);
  }
});

// POST /policies/:id/versions/:versionId/rules — add a security rule (draft versions only)
policyRouter.post('/policies/:id/versions/:versionId/rules', async (req, res, next) => {
  try {
    const body = parseBody(createRuleSchema, req, res);
    if (!body) return;

    const found = await findWorkspacePolicy(req, res);
    if (!found) return;
    if (!requirePolicyManager(found.role, res)) return;

    const versionId = paramId(req, 'versionId');
    const version = await findPolicyVersion(found.policy.id, versionId);
    if (!version) {
      return res.status(404).json({ error: 'Policy version not found' });
    }
    if (version.status !== 'DRAFT') {
      return res.status(409).json({ error: 'Only draft policy versions can be modified' });
    }

    const rule = await db.orm.public.SecurityRule.create({
      policyVersionId: version.id,
      name: body.name,
      description: body.description ?? null,
      ruleType: body.ruleType,
      conditions: body.conditions,
      action: body.action,
      ...(body.priority === undefined ? {} : { priority: body.priority }),
      ...(body.enabled === undefined ? {} : { enabled: body.enabled }),
    });

    return res.status(201).json({ rule });
  } catch (err) {
    return next(err);
  }
});

// PATCH /policies/:id/versions/:versionId/rules/:ruleId — update a rule (draft versions only)
policyRouter.patch('/policies/:id/versions/:versionId/rules/:ruleId', async (req, res, next) => {
  try {
    const body = parseBody(updateRuleSchema, req, res);
    if (!body) return;

    const found = await findWorkspacePolicy(req, res);
    if (!found) return;
    if (!requirePolicyManager(found.role, res)) return;

    const versionId = paramId(req, 'versionId');
    const version = await findPolicyVersion(found.policy.id, versionId);
    if (!version) {
      return res.status(404).json({ error: 'Policy version not found' });
    }
    if (version.status !== 'DRAFT') {
      return res.status(409).json({ error: 'Only draft policy versions can be modified' });
    }

    const ruleId = paramId(req, 'ruleId');
    const rule = isUuid(ruleId)
      ? await db.orm.public.SecurityRule
          .where({ id: ruleId })
          .where({ policyVersionId: version.id })
          .first()
      : null;
    if (!rule) {
      return res.status(404).json({ error: 'Rule not found' });
    }

    if (body.conditions !== undefined) {
      const effectiveType = (body.ruleType ?? rule.ruleType) as RuleTypeKey;
      const conditionsCheck = conditionsByType[effectiveType].safeParse(body.conditions);
      if (!conditionsCheck.success) {
        return res.status(400).json({
          error: `conditions do not match the ${effectiveType} schema`,
          issues: conditionsCheck.error.issues,
        });
      }
    }

    const updated = await db.orm.public.SecurityRule
      .where({ id: rule.id })
      .update(stripUndefined(body));

    return res.json({ rule: updated });
  } catch (err) {
    return next(err);
  }
});

// DELETE /policies/:id/versions/:versionId/rules/:ruleId — remove a rule (draft versions only)
policyRouter.delete('/policies/:id/versions/:versionId/rules/:ruleId', async (req, res, next) => {
  try {
    const found = await findWorkspacePolicy(req, res);
    if (!found) return;
    if (!requirePolicyManager(found.role, res)) return;

    const version = await findPolicyVersion(found.policy.id, paramId(req, 'versionId'));
    if (!version) {
      return res.status(404).json({ error: 'Policy version not found' });
    }
    if (version.status !== 'DRAFT') {
      return res.status(409).json({ error: 'Only draft policy versions can be modified' });
    }

    const ruleId = paramId(req, 'ruleId');
    const rule = isUuid(ruleId)
      ? await db.orm.public.SecurityRule
          .where({ id: ruleId })
          .where({ policyVersionId: version.id })
          .first()
      : null;
    if (!rule) {
      return res.status(404).json({ error: 'Rule not found' });
    }

    await db.orm.public.SecurityRule.where({ id: rule.id }).delete();
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
});

// POST /policies/:id/versions/:versionId/publish — publish a version (transactional, serialized per policy)
policyRouter.post('/policies/:id/versions/:versionId/publish', async (req, res, next) => {
  try {
    const found = await findWorkspacePolicy(req, res);
    if (!found) return;
    if (!requirePolicyManager(found.role, res)) return;

    const versionId = paramId(req, 'versionId');
    const precheck = await findPolicyVersion(found.policy.id, versionId);
    if (!precheck) {
      return res.status(404).json({ error: 'Policy version not found' });
    }

    const outcome = await db.transaction(async (tx) => {
      // Lock the policy row so concurrent publishes of different versions serialize.
      const lockedPolicy = await tx.orm.public.Policy
        .where({ id: found.policy.id })
        .forUpdate()
        .first();
      if (!lockedPolicy) return { kind: 'notfound' } as const;

      const version = await tx.orm.public.PolicyVersion
        .where({ id: precheck.id })
        .where({ policyId: found.policy.id })
        .forUpdate()
        .first();
      if (!version) return { kind: 'notfound' } as const;
      if (version.status === 'ARCHIVED') {
        return { kind: 'conflict', error: 'Cannot publish an archived policy version' } as const;
      }

      await tx.orm.public.PolicyVersion
        .where({ policyId: found.policy.id })
        .where((v) => v.status.eq('PUBLISHED'))
        .where((v) => v.id.neq(version.id))
        .update({ status: 'ARCHIVED' });

      const published = await tx.orm.public.PolicyVersion
        .where({ id: version.id })
        .update({ status: 'PUBLISHED', publishedAt: new Date() });

      const policy = await tx.orm.public.Policy
        .where({ id: found.policy.id })
        .update({ status: 'ACTIVE' });

      return { kind: 'ok', version: published, policy } as const;
    });

    if (outcome.kind === 'notfound') {
      return res.status(404).json({ error: 'Policy version not found' });
    }
    if (outcome.kind === 'conflict') {
      return res.status(409).json({ error: outcome.error });
    }
    return res.json({ version: outcome.version, policy: outcome.policy });
  } catch (err) {
    return next(err);
  }
});

// POST /targets/:targetId/policies — assign a policy to a target
policyRouter.post('/targets/:targetId/policies', async (req, res, next) => {
  try {
    const body = parseBody(assignPolicySchema, req, res);
    if (!body) return;

    const found = await findWorkspaceTarget(req, res);
    if (!found) return;
    if (!requirePolicyManager(found.role, res)) return;

    const policy = isUuid(body.policyId)
      ? await db.orm.public.Policy
          .where({ id: body.policyId })
          .where({ workspaceId: found.workspaceId })
          .first()
      : null;
    if (!policy) {
      return res.status(404).json({ error: 'Policy not found' });
    }

    const publishedVersion = await db.orm.public.PolicyVersion
      .where({ policyId: policy.id })
      .where((v) => v.status.eq('PUBLISHED'))
      .first();
    if (!publishedVersion) {
      return res.status(409).json({ error: 'Policy has no published version' });
    }

    const existing = await db.orm.public.TargetPolicy
      .where({ targetId: found.target.id, policyId: policy.id })
      .first();

    const assignment = existing
      ? await db.orm.public.TargetPolicy
          .where({ id: existing.id })
          .update(stripUndefined({ enabled: body.enabled, assignedById: req.user!.id }))
      : await db.orm.public.TargetPolicy.create({
          targetId: found.target.id,
          policyId: policy.id,
          enabled: body.enabled ?? true,
          assignedById: req.user!.id,
        });

    return res.status(existing ? 200 : 201).json({ assignment });
  } catch (err) {
    return next(err);
  }
});

// GET /targets/:targetId/policies — list policies assigned to a target
policyRouter.get('/targets/:targetId/policies', async (req, res, next) => {
  try {
    const found = await findWorkspaceTarget(req, res);
    if (!found) return;

    const assignments = await db.orm.public.TargetPolicy
      .where({ targetId: found.target.id })
      .include('policy')
      .orderBy((a) => a.assignedAt.desc())
      .all();

    return res.json({ assignments });
  } catch (err) {
    return next(err);
  }
});
