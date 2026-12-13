import crypto from 'node:crypto';
import { db } from '@repo/db';

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${base || 'workspace'}-${crypto.randomBytes(3).toString('hex')}`;
}

/**
 * Makes sure the user belongs to at least one workspace. If they have none, a
 * personal workspace is created with the user as OWNER.
 *
 * Runs in a transaction that locks the user row, so concurrent first requests
 * (e.g. the console firing several queries at once) create exactly one
 * workspace. Returns the user's memberships afterwards.
 */
export async function ensurePersonalWorkspace(user: { id: string; name: string }) {
  return db.transaction(async (tx) => {
    await tx.orm.public.User.where({ id: user.id }).forUpdate().first();

    const existing = await tx.orm.public.WorkspaceMember.where({ userId: user.id }).all();
    if (existing.length > 0) return existing;

    const firstName = user.name.trim().split(/\s+/)[0] || 'My';
    const name = `${firstName}'s workspace`;

    const workspace = await tx.orm.public.Workspace.create({
      name,
      slug: slugify(name),
      createdById: user.id,
    });

    const membership = await tx.orm.public.WorkspaceMember.create({
      userId: user.id,
      workspaceId: workspace.id,
      role: 'OWNER',
    });

    await tx.orm.public.AuditLog.create({
      workspaceId: workspace.id,
      actorId: user.id,
      action: 'WORKSPACE_CREATED',
      entityType: 'Workspace',
      entityId: workspace.id,
      description: 'Personal workspace created automatically',
      metadata: { source: 'AUTO_PROVISION' },
    });

    return [membership];
  });
}
