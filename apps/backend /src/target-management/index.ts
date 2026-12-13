import { Router } from 'express';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { db } from '@repo/db';
import { requireAuth } from '../middleware/auth.js';
import { isUuid, paramId, parseBody, resolveWorkspaceId, stripUndefined } from '../lib/request.js';

export const targetRouter: Router = Router();

targetRouter.use(requireAuth);

const createTargetSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  endpoint: z.url().optional(),
});

const updateTargetSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).nullable().optional(),
  endpoint: z.url().nullable().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).optional(),
});

const createToolSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(2000).optional(),
  inputSchema: z.record(z.string(), z.any()),
  enabled: z.boolean().optional(),
});

const updateToolSchema = z.object({
  description: z.string().max(2000).nullable().optional(),
  inputSchema: z.record(z.string(), z.any()).optional(),
  enabled: z.boolean().optional(),
});

const putConfigurationSchema = z.object({
  model: z.string().min(1).max(200),
  systemPrompt: z.string().max(50_000).nullable().optional(),
  temperature: z.number().min(0).max(2).optional(),
  maxSteps: z.number().int().min(1).max(100).optional(),
  settings: z.record(z.string(), z.any()).nullable().optional(),
});

async function findWorkspaceTarget(req: Request, res: Response) {
  const ws = await resolveWorkspaceId(req);
  if (!ws.ok) {
    res.status(ws.status).json({ error: ws.error });
    return null;
  }
  const id = paramId(req, 'id');
  const target = isUuid(id)
    ? await db.orm.public.Target
        .where({ id })
        .where({ workspaceId: ws.workspaceId })
        .first()
    : null;
  if (!target) {
    res.status(404).json({ error: 'Target not found' });
    return null;
  }
  return { target, workspaceId: ws.workspaceId };
}

// POST /targets — create a target
targetRouter.post('/', async (req, res, next) => {
  try {
    const body = parseBody(createTargetSchema, req, res);
    if (!body) return;

    const ws = await resolveWorkspaceId(req);
    if (!ws.ok) return res.status(ws.status).json({ error: ws.error });

    const duplicate = await db.orm.public.Target
      .where({ workspaceId: ws.workspaceId })
      .where({ name: body.name })
      .first();
    if (duplicate) {
      return res.status(409).json({ error: 'A target with this name already exists in the workspace' });
    }

    const target = await db.orm.public.Target.create({
      workspaceId: ws.workspaceId,
      name: body.name,
      description: body.description ?? null,
      endpoint: body.endpoint ?? null,
    });

    return res.status(201).json({ target });
  } catch (err) {
    return next(err);
  }
});

// GET /targets — list workspace targets (excludes archived)
targetRouter.get('/', async (req, res, next) => {
  try {
    const ws = await resolveWorkspaceId(req);
    if (!ws.ok) return res.status(ws.status).json({ error: ws.error });

    const targets = await db.orm.public.Target
      .where({ workspaceId: ws.workspaceId })
      .where((t) => t.status.neq('ARCHIVED'))
      .orderBy((t) => t.createdAt.desc())
      .all();

    return res.json({ targets });
  } catch (err) {
    return next(err);
  }
});

// GET /targets/:id — target details with tools and configuration
targetRouter.get('/:id', async (req, res, next) => {
  try {
    const found = await findWorkspaceTarget(req, res);
    if (!found) return;

    const target = await db.orm.public.Target
      .where({ id: found.target.id })
      .include('tools')
      .include('configuration')
      .first();

    return res.json({ target });
  } catch (err) {
    return next(err);
  }
});

// PATCH /targets/:id — update target
targetRouter.patch('/:id', async (req, res, next) => {
  try {
    const body = parseBody(updateTargetSchema, req, res);
    if (!body) return;

    const found = await findWorkspaceTarget(req, res);
    if (!found) return;

    if (body.name && body.name !== found.target.name) {
      const duplicate = await db.orm.public.Target
        .where({ workspaceId: found.workspaceId })
        .where({ name: body.name })
        .first();
      if (duplicate) {
        return res.status(409).json({ error: 'A target with this name already exists in the workspace' });
      }
    }

    const target = await db.orm.public.Target
      .where({ id: found.target.id })
      .update(stripUndefined(body));

    return res.json({ target });
  } catch (err) {
    return next(err);
  }
});

// DELETE /targets/:id — archive the target (scans keep their Restrict FK)
targetRouter.delete('/:id', async (req, res, next) => {
  try {
    const found = await findWorkspaceTarget(req, res);
    if (!found) return;

    const target = await db.orm.public.Target
      .where({ id: found.target.id })
      .update({ status: 'ARCHIVED' });

    return res.json({ target });
  } catch (err) {
    return next(err);
  }
});

// POST /targets/:id/tools — register a tool
targetRouter.post('/:id/tools', async (req, res, next) => {
  try {
    const body = parseBody(createToolSchema, req, res);
    if (!body) return;

    const found = await findWorkspaceTarget(req, res);
    if (!found) return;

    const duplicate = await db.orm.public.TargetTool
      .where({ targetId: found.target.id })
      .where({ name: body.name })
      .first();
    if (duplicate) {
      return res.status(409).json({ error: 'A tool with this name is already registered' });
    }

    const tool = await db.orm.public.TargetTool.create({
      targetId: found.target.id,
      name: body.name,
      description: body.description ?? null,
      inputSchema: body.inputSchema,
      ...(body.enabled === undefined ? {} : { enabled: body.enabled }),
    });

    return res.status(201).json({ tool });
  } catch (err) {
    return next(err);
  }
});

// GET /targets/:id/tools — list registered tools
targetRouter.get('/:id/tools', async (req, res, next) => {
  try {
    const found = await findWorkspaceTarget(req, res);
    if (!found) return;

    const tools = await db.orm.public.TargetTool
      .where({ targetId: found.target.id })
      .orderBy((t) => t.createdAt.asc())
      .all();

    return res.json({ tools });
  } catch (err) {
    return next(err);
  }
});

// PATCH /targets/:id/tools/:toolId — update a tool
targetRouter.patch('/:id/tools/:toolId', async (req, res, next) => {
  try {
    const body = parseBody(updateToolSchema, req, res);
    if (!body) return;

    const found = await findWorkspaceTarget(req, res);
    if (!found) return;

    const toolId = paramId(req, 'toolId');
    const existing = isUuid(toolId)
      ? await db.orm.public.TargetTool
          .where({ id: toolId })
          .where({ targetId: found.target.id })
          .first()
      : null;
    if (!existing) {
      return res.status(404).json({ error: 'Tool not found' });
    }

    const tool = await db.orm.public.TargetTool
      .where({ id: existing.id })
      .update(stripUndefined(body));

    return res.json({ tool });
  } catch (err) {
    return next(err);
  }
});

// PUT /targets/:id/configuration — upsert target configuration
targetRouter.put('/:id/configuration', async (req, res, next) => {
  try {
    const body = parseBody(putConfigurationSchema, req, res);
    if (!body) return;

    const found = await findWorkspaceTarget(req, res);
    if (!found) return;

    const configValues = stripUndefined({
      systemPrompt: body.systemPrompt,
      temperature: body.temperature,
      maxSteps: body.maxSteps,
      settings: body.settings,
    });

    const configuration = await db.orm.public.TargetConfiguration
      .where({ targetId: found.target.id })
      .upsert({
        create: { targetId: found.target.id, model: body.model, ...configValues },
        update: { model: body.model, ...configValues },
      });

    return res.json({ configuration });
  } catch (err) {
    return next(err);
  }
});
