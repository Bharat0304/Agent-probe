import type { Request, Response } from 'express';
import type { z } from 'zod';
import { db } from '@repo/db';
import { ensurePersonalWorkspace } from './workspace.js';

export function queryString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

export type Defined<T> = { [K in keyof T]?: Exclude<T[K], undefined> };

export function stripUndefined<T extends object>(obj: T): Defined<T> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) out[key] = value;
  }
  return out as Defined<T>;
}

export type WorkspaceResolution =
  | { ok: true; workspaceId: string; role: string }
  | { ok: false; status: number; error: string };

export async function resolveWorkspaceId(req: Request): Promise<WorkspaceResolution> {
  const userId = req.user!.id;
  const headerValue = req.headers['x-workspace-id'];
  const queryWorkspaceId = req.query['workspaceId'];
  const requested =
    queryString(Array.isArray(queryWorkspaceId) ? queryWorkspaceId[0] : queryWorkspaceId) ??
    queryString(Array.isArray(headerValue) ? headerValue[0] : headerValue);

  if (requested) {
    const membership = await db.orm.public.WorkspaceMember
      .where({ userId })
      .where({ workspaceId: requested })
      .first();
    return membership
      ? { ok: true, workspaceId: requested, role: membership.role }
      : { ok: false, status: 403, error: 'Not a member of this workspace' };
  }

  let memberships = await db.orm.public.WorkspaceMember.where({ userId }).all();
  if (memberships.length === 0) {
    // Accounts created before auto-provisioning have no workspace: give them one.
    memberships = await ensurePersonalWorkspace(req.user!);
  }
  if (memberships.length === 1) {
    return { ok: true, workspaceId: memberships[0]!.workspaceId, role: memberships[0]!.role };
  }
  if (memberships.length === 0) {
    return { ok: false, status: 403, error: 'User has no workspace' };
  }
  return { ok: false, status: 400, error: 'workspaceId is required (multiple workspaces)' };
}

export function parseBody<T>(schema: z.ZodType<T>, req: Request, res: Response): T | null {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input', issues: parsed.error.issues });
    return null;
  }
  return parsed.data;
}

export function paramId(req: Request, name: string): string {
  const value = req.params[name];
  return Array.isArray(value) ? value[0]! : value!;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function isUniqueViolation(err: unknown): boolean {
  let current: unknown = err;
  while (current && typeof current === 'object') {
    if ((current as { code?: string }).code === '23505') return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}
