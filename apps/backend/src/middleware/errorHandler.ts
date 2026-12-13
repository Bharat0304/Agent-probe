import type { Request, Response, NextFunction } from 'express';
import type { ApiError } from '../types/index.js';

export function notFoundHandler(_req: Request, res: Response) {
  const body: ApiError = { error: 'Not found' };
  return res.status(404).json(body);
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  console.error(err);

  const body: ApiError = { error: 'Internal server error' };
  return res.status(500).json(body);
}
