import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '@repo/db';
import { signAuthToken } from '../lib/jwt.js';
import { ensurePersonalWorkspace } from '../lib/workspace.js';

export const authRouter:Router = Router();

const signupSchema = z.object({
  name: z.string().min(1),
  email: z.email(),
  password: z.string().min(8),
});

const signinSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

authRouter.post('/signup', async (req, res) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid input', issues: parsed.error.issues });
  }

  const { name, email, password } = parsed.data;

  const existing = await db.orm.public.User.where({ email }).first();
  if (existing) {
    return res.status(409).json({ error: 'Email already registered' });
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await db.orm.public.User.create({
    name,
    email,
    passwordHash,
  });

  await ensurePersonalWorkspace(user);

  const token = signAuthToken({ sub: user.id, email: user.email });

  return res.status(201).json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      status: user.status,
    },
  });
});

authRouter.post('/signin', async (req, res) => {
  const parsed = signinSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid input', issues: parsed.error.issues });
  }

  const { email, password } = parsed.data;

  const user = await db.orm.public.User
    .where({ email })
    .select('id', 'name', 'email', 'passwordHash', 'avatarUrl', 'status')
    .first();

  if (!user || !user.passwordHash) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  if (user.status !== 'ACTIVE') {
    return res.status(403).json({ error: 'Account is not active' });
  }

  await db.orm.public.User.where({ id: user.id }).update({ lastLoginAt: new Date() });

  const token = signAuthToken({ sub: user.id, email: user.email });

  return res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      status: user.status,
    },
  });
});

// POST /signout — clears the httpOnly session cookie set by OAuth sign-in.
// Bearer tokens held by the client are discarded client-side.
authRouter.post('/signout', (_req, res) => {
  res.clearCookie('token', { httpOnly: true, sameSite: 'lax' });
  return res.status(204).end();
});
