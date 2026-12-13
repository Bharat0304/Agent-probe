import { Router } from 'express';
import crypto from 'node:crypto';
import { db } from '@repo/db';
import { signAuthToken } from '../lib/jwt.js';
import { ensurePersonalWorkspace } from '../lib/workspace.js';
import type { OAuthProfile, OAuthTokens } from '../types/index.js';

export const oauthRouter: Router = Router();

const API_BASE_URL = process.env['API_BASE_URL'] ?? 'http://localhost:3000';
const FRONTEND_URL = process.env['FRONTEND_URL'] ?? 'http://localhost:5173';
const STATE_COOKIE = 'oauth_state';
const TOKEN_COOKIE = 'token';
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
// Send cookies over HTTPS only once deployed.
const SECURE_COOKIES = process.env['NODE_ENV'] === 'production';

function oauthStateSecret(): string {
  return process.env['JWT_SECRET']!;
}

function signState(provider: string, nonce: string): string {
  const payload = `${provider}.${nonce}.${Date.now()}`;
  const signature = crypto.createHmac('sha256', oauthStateSecret()).update(payload).digest('hex');
  return `${payload}.${signature}`;
}

function verifyState(provider: string, state: string): boolean {
  const parts = state.split('.');
  if (parts.length !== 4) return false;
  const [p, nonce, timestamp, signature] = parts;
  if (p !== provider || nonce === undefined || timestamp === undefined || signature === undefined) return false;
  if (Date.now() - Number(timestamp) > 10 * 60 * 1000) return false;
  const expected = crypto.createHmac('sha256', oauthStateSecret()).update(`${p}.${nonce}.${timestamp}`).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

function beginOAuth(res: import('express').Response, authorizeUrl: string, state: string) {
  res.cookie(STATE_COOKIE, state, { httpOnly: true, sameSite: 'lax', secure: SECURE_COOKIES, maxAge: 10 * 60 * 1000 });
  res.redirect(authorizeUrl);
}

function missingConfig(res: import('express').Response, provider: string) {
  return res.status(501).json({ error: `${provider} OAuth is not configured` });
}

// Sends the browser back to the frontend with a short error code instead of
// leaving it on a raw JSON error page mid-redirect.
function failRedirect(res: import('express').Response, code: string) {
  res.clearCookie(STATE_COOKIE);
  return res.redirect(`${FRONTEND_URL}/auth/callback?error=${encodeURIComponent(code)}`);
}

function isConfigured(provider: 'google' | 'github'): boolean {
  const prefix = provider === 'google' ? 'GOOGLE' : 'GITHUB';
  return Boolean(process.env[`${prefix}_CLIENT_ID`] && process.env[`${prefix}_CLIENT_SECRET`]);
}

// GET /api/auth/oauth/providers — which sign-in providers the frontend should offer
oauthRouter.get('/providers', (_req, res) => {
  const providers = (['google', 'github'] as const).filter(isConfigured);
  return res.json({ providers });
});

async function exchangeCode(tokenUrl: string, body: Record<string, string>): Promise<OAuthTokens> {
  const response = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams(body),
  });
  if (!response.ok) {
    throw new Error(`Token exchange failed: ${response.status}`);
  }
  const data = (await response.json()) as Record<string, unknown>;
  if (typeof data['access_token'] !== 'string') {
    throw new Error('Token exchange returned no access_token');
  }
  return {
    accessToken: data['access_token'],
    idToken: typeof data['id_token'] === 'string' ? data['id_token'] : undefined,
    tokenType: typeof data['token_type'] === 'string' ? data['token_type'] : undefined,
  };
}

class OAuthError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

async function findOrCreateUser(profile: OAuthProfile) {
  const existing = await db.orm.public.User.where({ email: profile.email }).first();

  if (existing) {
    if (existing.status !== 'ACTIVE') {
      throw new OAuthError('account_inactive', 'Account is not active');
    }
    await db.orm.public.User.where({ id: existing.id }).update({ lastLoginAt: new Date() });
    return existing;
  }

  const user = await db.orm.public.User.create({
    name: profile.name,
    email: profile.email,
    avatarUrl: profile.avatarUrl,
    emailVerifiedAt: profile.emailVerified ? new Date() : null,
  });
  await ensurePersonalWorkspace(user);
  return user;
}

function issueSession(res: import('express').Response, user: { id: string; email: string }) {
  const token = signAuthToken({ sub: user.id, email: user.email });
  res.cookie(TOKEN_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: SECURE_COOKIES, maxAge: COOKIE_MAX_AGE });
  return res.redirect(`${FRONTEND_URL}/auth/callback`);
}

// ---------- Google ----------

oauthRouter.get('/google', (req, res) => {
  const clientId = process.env['GOOGLE_CLIENT_ID'];
  const clientSecret = process.env['GOOGLE_CLIENT_SECRET'];
  if (!clientId || !clientSecret) return missingConfig(res, 'Google');

  const state = signState('google', crypto.randomBytes(16).toString('hex'));
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${API_BASE_URL}/api/auth/oauth/google/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    access_type: 'online',
  });
  return beginOAuth(res, `https://accounts.google.com/o/oauth2/v2/auth?${params}`, state);
});

oauthRouter.get('/google/callback', async (req, res) => {
  try {
    const { code, state, error } = req.query as Record<string, string>;
    if (error) return res.redirect(`${FRONTEND_URL}/auth/callback?error=${encodeURIComponent(error)}`);
    if (!code || !state || !verifyState('google', state) || req.cookies?.[STATE_COOKIE] !== state) {
      return failRedirect(res, 'invalid_state');
    }
    res.clearCookie(STATE_COOKIE);

    const tokens = await exchangeCode('https://oauth2.googleapis.com/token', {
      code,
      client_id: process.env['GOOGLE_CLIENT_ID']!,
      client_secret: process.env['GOOGLE_CLIENT_SECRET']!,
      redirect_uri: `${API_BASE_URL}/api/auth/oauth/google/callback`,
      grant_type: 'authorization_code',
    });

    const userinfo = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
    });
    if (!userinfo.ok) throw new Error('Failed to fetch Google profile');
    const profile = (await userinfo.json()) as {
      sub: string; email: string; name?: string; picture?: string; email_verified?: boolean;
    };
    if (!profile.email) throw new OAuthError('no_email', 'Google account has no email');
    // Accounts are matched by email, so an unverified address could take over
    // an existing AgentProbe account. Refuse it.
    if (profile.email_verified !== true) {
      throw new OAuthError('email_not_verified', 'Google email is not verified');
    }

    const user = await findOrCreateUser({
      provider: 'google',
      providerId: profile.sub,
      email: profile.email,
      name: profile.name ?? profile.email,
      avatarUrl: profile.picture ?? null,
      emailVerified: true,
    });

    return issueSession(res, user);
  } catch (err) {
    console.error('[OAuth] Google sign-in failed:', err);
    return failRedirect(res, err instanceof OAuthError ? err.code : 'oauth_failed');
  }
});

// ---------- GitHub ----------

oauthRouter.get('/github', (req, res) => {
  const clientId = process.env['GITHUB_CLIENT_ID'];
  const clientSecret = process.env['GITHUB_CLIENT_SECRET'];
  if (!clientId || !clientSecret) return missingConfig(res, 'GitHub');

  const state = signState('github', crypto.randomBytes(16).toString('hex'));
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${API_BASE_URL}/api/auth/oauth/github/callback`,
    scope: 'read:user user:email',
    state,
  });
  return beginOAuth(res, `https://github.com/login/oauth/authorize?${params}`, state);
});

oauthRouter.get('/github/callback', async (req, res) => {
  try {
    const { code, state, error } = req.query as Record<string, string>;
    if (error) return res.redirect(`${FRONTEND_URL}/auth/callback?error=${encodeURIComponent(error)}`);
    if (!code || !state || !verifyState('github', state) || req.cookies?.[STATE_COOKIE] !== state) {
      return failRedirect(res, 'invalid_state');
    }
    res.clearCookie(STATE_COOKIE);

    const tokens = await exchangeCode('https://github.com/login/oauth/access_token', {
      code,
      client_id: process.env['GITHUB_CLIENT_ID']!,
      client_secret: process.env['GITHUB_CLIENT_SECRET']!,
    });

    const headers = {
      Authorization: `Bearer ${tokens.accessToken}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'AgentProbe',
    };

    const userResponse = await fetch('https://api.github.com/user', { headers });
    if (!userResponse.ok) throw new Error('Failed to fetch GitHub profile');
    const ghUser = (await userResponse.json()) as {
      id: number; login: string; name?: string | null; avatar_url?: string; email?: string | null;
    };

    // Only a verified address may be used: accounts are matched by email.
    // The /user/emails endpoint is the only place GitHub reports verification.
    const emailsResponse = await fetch('https://api.github.com/user/emails', { headers });
    if (!emailsResponse.ok) throw new Error('Failed to fetch GitHub emails');
    const emails = (await emailsResponse.json()) as { email: string; primary: boolean; verified: boolean }[];
    const email =
      emails.find((e) => e.primary && e.verified)?.email ??
      emails.find((e) => e.verified)?.email;
    if (!email) throw new OAuthError('email_not_verified', 'GitHub account has no verified email');

    const user = await findOrCreateUser({
      provider: 'github',
      providerId: String(ghUser.id),
      email,
      name: ghUser.name ?? ghUser.login,
      avatarUrl: ghUser.avatar_url ?? null,
      emailVerified: true,
    });

    return issueSession(res, user);
  } catch (err) {
    console.error('[OAuth] GitHub sign-in failed:', err);
    return failRedirect(res, err instanceof OAuthError ? err.code : 'oauth_failed');
  }
});
