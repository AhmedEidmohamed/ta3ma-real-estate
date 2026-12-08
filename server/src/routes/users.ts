import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '../db/knex';
import { insertReturningId } from '../lib/insert';
import { HttpError, wrap } from '../lib/http';
import { isActiveValue } from '../lib/auth';

const router = Router();

const roleSchema = z.enum(['admin', 'user']);

const createSchema = z.object({
  name: z.string().trim().min(2, 'الاسم مطلوب'),
  email: z.string().trim().email('بريد إلكتروني غير صحيح'),
  password: z.string().min(8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل'),
  role: roleSchema.default('user'),
});

const updateSchema = z.object({
  name: z.string().trim().min(2, 'الاسم مطلوب').optional(),
  email: z.string().trim().email('بريد إلكتروني غير صحيح').optional(),
  role: roleSchema.optional(),
});

const passwordSchema = z.object({
  password: z.string().min(8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل'),
});

const statusSchema = z.object({ isActive: z.boolean() });

const publicUser = (row: any) => ({
  id: Number(row.id),
  name: row.name,
  email: row.email,
  role: row.role === 'admin' ? 'admin' : 'user',
  isActive: isActiveValue(row.is_active),
  createdAt: row.created_at,
});

async function activeAdminCount(exceptId?: number): Promise<number> {
  const query = db('users').where({ role: 'admin' }).whereNot('is_active', false);
  if (exceptId) query.whereNot('id', exceptId);
  const row = await query.count('* as total').first();
  return Number((row as any)?.total ?? 0);
}

router.get(
  '/',
  wrap(async (_req, res) => {
    const rows = await db('users').orderBy([{ column: 'role', order: 'asc' }, { column: 'name', order: 'asc' }]);
    res.json({ items: rows.map(publicUser), total: rows.length });
  }),
);

router.post(
  '/',
  wrap(async (req, res) => {
    const input = createSchema.parse(req.body);
    const existing = await db('users').whereRaw('LOWER(email) = ?', [input.email.toLowerCase()]).first();
    if (existing) throw new HttpError(409, 'هذا البريد الإلكتروني مستخدم بالفعل');
    const passwordHash = await bcrypt.hash(input.password, 10);
    const id = await insertReturningId(db, 'users', {
      name: input.name,
      email: input.email,
      password_hash: passwordHash,
      role: input.role,
      is_active: true,
    });
    const row = await db('users').where({ id }).first();
    res.status(201).json({ user: publicUser(row) });
  }),
);

router.patch(
  '/:id',
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const input = updateSchema.parse(req.body);
    const row = await db('users').where({ id }).first();
    if (!row) throw new HttpError(404, 'المستخدم غير موجود');

    if (input.email && input.email.toLowerCase() !== String(row.email).toLowerCase()) {
      const clash = await db('users').whereRaw('LOWER(email) = ?', [input.email.toLowerCase()]).whereNot('id', id).first();
      if (clash) throw new HttpError(409, 'هذا البريد الإلكتروني مستخدم بالفعل');
    }

    if (input.role && input.role !== row.role && row.role === 'admin') {
      const others = await activeAdminCount(id);
      if (others === 0) throw new HttpError(400, 'لا يمكن إزالة صلاحية المدير من آخر حساب مدير نشط');
    }

    await db('users').where({ id }).update({
      ...(input.name ? { name: input.name } : {}),
      ...(input.email ? { email: input.email } : {}),
      ...(input.role ? { role: input.role } : {}),
    });
    const updated = await db('users').where({ id }).first();
    res.json({ user: publicUser(updated) });
  }),
);

router.post(
  '/:id/password',
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const { password } = passwordSchema.parse(req.body);
    const row = await db('users').where({ id }).first();
    if (!row) throw new HttpError(404, 'المستخدم غير موجود');
    const passwordHash = await bcrypt.hash(password, 10);
    await db('users').where({ id }).update({ password_hash: passwordHash });
    res.json({ ok: true });
  }),
);

router.post(
  '/:id/status',
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const { isActive } = statusSchema.parse(req.body);
    const row = await db('users').where({ id }).first();
    if (!row) throw new HttpError(404, 'المستخدم غير موجود');

    if (!isActive) {
      if (req.user?.id === id) throw new HttpError(400, 'لا يمكنك إيقاف حسابك الحالي');
      if (row.role === 'admin') {
        const others = await activeAdminCount(id);
        if (others === 0) throw new HttpError(400, 'لا يمكن إيقاف آخر حساب مدير نشط');
      }
    }

    await db('users').where({ id }).update({ is_active: isActive });
    const updated = await db('users').where({ id }).first();
    res.json({ user: publicUser(updated) });
  }),
);

export default router;
