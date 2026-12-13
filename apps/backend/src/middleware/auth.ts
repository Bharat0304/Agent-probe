import type { Request, Response, NextFunction } from 'express';
import { db } from '@repo/db';
import { verifyAuthToken } from '../lib/jwt.js';
import type { AuthUser } from '../types/index.js';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice('Bearer '.length);
  }
  const cookieToken = req.cookies?.['token'];
  return typeof cookieToken === 'string' ? cookieToken : null;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Missing authentication token' });
  }

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  const user = await db.orm.public.User
    .where({ id: payload.sub })
    .select('id', 'name', 'email', 'avatarUrl', 'status')
    .first();

  if (!user || user.status !== 'ACTIVE') {
    return res.status(401).json({ error: 'User not found or inactive' });
  }

  req.user = {
    id: user.id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
    status: user.status,
  };

  return next();
}
