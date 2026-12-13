import jwt from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';
import type { TokenPayload } from '../types/index.js';

const secret = process.env['JWT_SECRET'];

if (!secret) {
  throw new Error('JWT_SECRET environment variable is not set');
}

export const JWT_SECRET: string = secret;

export type { TokenPayload };
export type { AuthUser, ApiError, OAuthProfile, OAuthTokens } from '../types/index.js';

export function signAuthToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: (process.env['JWT_EXPIRES_IN'] ?? '7d') as NonNullable<SignOptions['expiresIn']>,
  });
}

export function verifyAuthToken(token: string): TokenPayload {
  return jwt.verify(token, JWT_SECRET) as unknown as TokenPayload;
}
