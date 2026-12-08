import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '../db/knex';
import { HttpError, wrap } from '../lib/http';
import { requireAuth, signToken } from '../lib/auth';

const router = Router();

const loginSchema = z.object({
  email: z.string().trim().min(1, 'البريد الإلكتروني مطلوب'),
  password: z.string().min(1, 'كلمة المرور مطلوبة'),
});

const publicUser = (user: { id: number; name: string; email: string; role: string }) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
});

router.post(
  '/login',
  wrap(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const user = await db('users').whereRaw('LOWER(email) = ?', [email.toLowerCase()]).first();
    if (!user) throw new HttpError(401, 'البريد الإلكتروني أو كلمة المرور غير صحيحة');

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) throw new HttpError(401, 'البريد الإلكتروني أو كلمة المرور غير صحيحة');

    res.json({ token: signToken(user), user: publicUser(user) });
  }),
);

router.get(
  '/me',
  requireAuth,
  wrap(async (req, res) => {
    const user = await db('users').where({ id: req.user!.id }).first();
    if (!user) throw new HttpError(404, 'المستخدم غير موجود');
    res.json({ user: publicUser(user) });
  }),
);

export default router;
