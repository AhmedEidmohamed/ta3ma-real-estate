import { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

type Handler = (req: Request, res: Response, next: NextFunction) => Promise<unknown>;

export const wrap = (fn: Handler): RequestHandler => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'بيانات غير صحيحة',
      details: err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    });
    return;
  }

  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, details: err.details });
    return;
  }

  const message = err instanceof Error ? err.message : String(err);
  if (/UNIQUE constraint failed|duplicate key value/i.test(message)) {
    res.status(409).json({ error: 'هذا السجل موجود بالفعل', details: message });
    return;
  }

  console.error('[unhandled]', err);
  res.status(500).json({ error: 'حدث خطأ في الخادم', details: process.env.NODE_ENV === 'production' ? undefined : message });
}
