import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { db } from '../db/knex';
import { HttpError } from './http';

export type Role = 'admin' | 'user';

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const normaliseRole = (value: unknown): Role => (value === 'admin' ? 'admin' : 'user');

/** SQLite stores booleans as 0/1 and Postgres as true/false, so accept both. */
export const isActiveValue = (value: unknown): boolean =>
  !(value === false || value === 0 || value === '0' || value === 'false');

export function signToken(user: { id: number; email: string; name: string; role: string }): string {
  return jwt.sign({ sub: String(user.id), email: user.email, name: user.name, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

/**
 * Verifies the token, then re-reads the user so a deactivated account or a changed role takes
 * effect immediately instead of waiting for the token to expire.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    next(new HttpError(401, 'مطلوب تسجيل الدخول'));
    return;
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret) as jwt.JwtPayload;
    const user = await db('users').where({ id: Number(payload.sub) }).first();
    if (!user) {
      next(new HttpError(401, 'انتهت الجلسة، يرجى تسجيل الدخول مرة أخرى'));
      return;
    }
    if (!isActiveValue(user.is_active)) {
      next(new HttpError(403, 'هذا الحساب موقوف، تواصل مع مدير النظام'));
      return;
    }
    req.user = {
      id: Number(user.id),
      email: String(user.email),
      name: String(user.name),
      role: normaliseRole(user.role),
    };
    next();
  } catch {
    next(new HttpError(401, 'انتهت الجلسة، يرجى تسجيل الدخول مرة أخرى'));
  }
}

/** Admin-only endpoints (user management). */
export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new HttpError(401, 'مطلوب تسجيل الدخول'));
    return;
  }
  if (req.user.role !== 'admin') {
    next(new HttpError(403, 'هذا الإجراء متاح لمدير النظام فقط'));
    return;
  }
  next();
}

/**
 * A user (employee) works the business data but may not delete records. v1 has no delete
 * endpoints yet; this keeps that rule in one place for when they are added.
 */
export function blockUserDeletes(req: Request, _res: Response, next: NextFunction): void {
  if (req.method === 'DELETE' && req.user?.role !== 'admin') {
    next(new HttpError(403, 'حذف السجلات متاح لمدير النظام فقط'));
    return;
  }
  next();
}
