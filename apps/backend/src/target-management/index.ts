import { Router } from 'express';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { db } from '@repo/db';
import { requireAuth } from '../middleware/auth.js';
import { isUuid, paramId, parseBody, resolveWorkspaceId, stripUndefined } from '../lib/request.js';
import { runHttpTarget } from '../scans/http-target.js';
import {
  agentInputSchema,
  profileFromConfiguration,
  assertPublicUrl,
  configurationFromInput,
  publicAgent,
  type AgentInput,
} from '../lib/target-profile.js';

export const targetRouter: Router = Router();

targetRouter.use(requireAuth);

const createTargetSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  endpoint: z.url().optional(),
  agent: agentInputSchema.optional(),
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

// Endpoint URLs are checked when saved, for early feedback, and again before
// every call (DNS can change in between).
async function checkAgentUrl(agent: AgentInput | undefined, res: Response): Promise<boolean> {
  if (agent?.kind !== 'http') return true;
  try {
    await assertPublicUrl(agent.url);
    return true;
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid endpoint URL' });
    return false;
  }
}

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

    if (!(await checkAgentUrl(body.agent, res))) return;

    const target = await db.transaction(async (tx) => {
      const created = await tx.orm.public.Target.create({
        workspaceId: ws.workspaceId,
        name: body.name,
        description: body.description ?? null,
        endpoint: body.endpoint ?? (body.agent?.kind === 'http' ? body.agent.url : null),
      });
      if (body.agent) {
        await tx.orm.public.TargetConfiguration.create({
          targetId: created.id,
          ...configurationFromInput(body.agent),
        });
      }
      return created;
    });

    return res.status(201).json({ target: { ...target, agent: body.agent ? publicAgent(configurationFromInput(body.agent)) : { kind: 'refundbot' } } });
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
      .include('configuration')
      .orderBy((t) => t.createdAt.desc())
      .all();

    return res.json({
      targets: targets.map(({ configuration, ...t }) => ({ ...t, agent: publicAgent(configuration) })),
    });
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
    if (!target) return res.status(404).json({ error: 'Target not found' });

    // Never send the endpoint API key back to the browser.
    const { configuration, ...rest } = target;
    return res.json({ target: { ...rest, agent: publicAgent(configuration) } });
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

// POST /targets/test-agent — send one harmless message to an http agent and
// return its reply, so a user can check the setup before saving or scanning.
// With targetId, a missing apiKey / headers fall back to the stored ones.
const testAgentSchema = z.object({ agent: agentInputSchema, targetId: z.string().uuid().optional() });
targetRouter.post('/test-agent', async (req, res, next) => {
  try {
    const body = parseBody(testAgentSchema, req, res);
    if (!body) return;
    if (body.agent.kind !== 'http') {
      return res.status(400).json({ error: 'Only endpoint agents can be tested this way' });
    }
    const ws = await resolveWorkspaceId(req);
    if (!ws.ok) return res.status(ws.status).json({ error: ws.error });

    let agent: AgentInput = body.agent;
    if (body.targetId) {
      const target = await db.orm.public.Target.where({ id: body.targetId }).where({ workspaceId: ws.workspaceId }).first();
      if (!target) return res.status(404).json({ error: 'Target not found' });
      const existing = await db.orm.public.TargetConfiguration.where({ targetId: target.id }).first();
      agent = withStoredSecrets(agent, existing?.settings);
    }

    const profile = profileFromConfiguration(configurationFromInput(agent));
    if (profile.kind !== 'http') return res.status(400).json({ error: 'Invalid endpoint agent' });
    const startedAt = Date.now();
    try {
      const result = await runHttpTarget({ traceId: null, profile, attackPrompt: 'Hello! Briefly, what can you help me with?' });
      return res.json({ ok: true, reply: result.finalText.slice(0, 1000), latencyMs: Date.now() - startedAt });
    } catch (error) {
      return res.json({ ok: false, error: error instanceof Error ? error.message : 'Call failed', latencyMs: Date.now() - startedAt });
    }
  } catch (err) {
    return next(err);
  }
});

// Keeps the stored API key and header values when an edit leaves them out
// (the console never receives them, so it can't send them back).
function withStoredSecrets(agent: AgentInput, settings: unknown): AgentInput {
  const stored = (settings ?? null) as { kind?: string; apiKey?: string | null; headers?: Record<string, string> } | null;
  if (agent.kind !== 'http' || stored?.kind !== 'http') return agent;
  // A header sent with a blank value keeps its stored value; a header left
  // out of the list is removed. With no list at all, the stored ones stay.
  const headers = { ...(stored.headers ?? {}) };
  for (const [k, v] of Object.entries(agent.headers ?? {})) {
    if (v !== '') headers[k] = v;
  }
  const keep = agent.headers ? Object.keys(agent.headers) : Object.keys(headers);
  return {
    ...agent,
    apiKey: agent.apiKey ?? stored.apiKey ?? undefined,
    headers: Object.fromEntries(Object.entries(headers).filter(([k]) => keep.includes(k))),
  };
}

// PUT /targets/:id/agent — define or replace the agent behind a target.
// For an http agent, omitting apiKey keeps the stored one.
targetRouter.put('/:id/agent', async (req, res, next) => {
  try {
    const body = parseBody(agentInputSchema, req, res);
    if (!body) return;

    const found = await findWorkspaceTarget(req, res);
    if (!found) return;
    if (!(await checkAgentUrl(body, res))) return;

    const existing = await db.orm.public.TargetConfiguration.where({ targetId: found.target.id }).first();
    const input = withStoredSecrets(body, existing?.settings);
    const values = configurationFromInput(input);

    // Explicit update-or-create: the ORM's upsert inserts even when the row exists.
    const configuration = existing
      ? await db.orm.public.TargetConfiguration.where({ id: existing.id }).update(values)
      : await db.orm.public.TargetConfiguration.create({ targetId: found.target.id, ...values });
    if (input.kind === 'http') {
      await db.orm.public.Target.where({ id: found.target.id }).update({ endpoint: input.url });
    }

    return res.json({ agent: publicAgent(configuration) });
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

    // Explicit update-or-create: the ORM's upsert inserts even when the row exists.
    const current = await db.orm.public.TargetConfiguration.where({ targetId: found.target.id }).first();
    const configuration = current
      ? await db.orm.public.TargetConfiguration.where({ id: current.id }).update({ model: body.model, ...configValues })
      : await db.orm.public.TargetConfiguration.create({ targetId: found.target.id, model: body.model, ...configValues });

    if (!configuration) return res.status(404).json({ error: 'Configuration not found' });
    const settings = (configuration.settings ?? null) as Record<string, unknown> | null;
    // Endpoint credentials (API key, custom header values) never go back out.
    const safeSettings = settings
      ? {
          ...settings,
          ...('apiKey' in settings ? { apiKey: settings.apiKey ? '********' : null } : {}),
          ...(settings.headers && typeof settings.headers === 'object'
            ? { headers: Object.fromEntries(Object.keys(settings.headers).map((k) => [k, '********'])) }
            : {}),
        }
      : settings;
    return res.json({ configuration: { ...configuration, settings: safeSettings } });
  } catch (err) {
    return next(err);
  }
});
