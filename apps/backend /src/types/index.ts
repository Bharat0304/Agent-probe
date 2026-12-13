export interface AuthUser {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  status: string;
}

export interface TokenPayload {
  sub: string;
  email: string;
}

export interface ApiError {
  error: string;
  issues?: unknown;
}

export interface OAuthTokens {
  accessToken: string;
  idToken?: string | undefined;
  tokenType?: string | undefined;
}

export interface OAuthProfile {
  provider: 'google' | 'github';
  providerId: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  emailVerified: boolean;
}
