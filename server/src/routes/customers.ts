import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/knex';
import { HttpError, wrap } from '../lib/http';
import { serializeCustomer, serializeContract } from '../lib/serialize';
import { insertReturningId } from '../lib/insert';

const router = Router();

const customerSchema = z.object({
  name: z.string().trim().min(2, 'اسم العميل مطلوب'),
  phone: z.string().trim().min(6, 'رقم الهاتف مطلوب'),
  email: z.string().trim().email('بريد إلكتروني غير صحيح').optional().nullable().or(z.literal('')),
  notes: z.string().max(2000).optional().nullable(),
});

router.get(
  '/',
  wrap(async (req, res) => {
    const search = typeof req.query.search === 'string' && req.query.search.trim() ? req.query.search.trim() : undefined;
    const query = db('customers').orderBy('id', 'desc');
    if (search) {
      query.where((builder) => {
        builder.where('name', 'like', `%${search}%`).orWhere('phone', 'like', `%${search}%`);
      });
    }
    const rows = await query;
    res.json({ items: rows.map(serializeCustomer), total: rows.length });
  }),
);

router.get(
  '/:id',
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const customer = await db('customers').where({ id }).first();
    if (!customer) throw new HttpError(404, 'العميل غير موجود');

    const reservations = await db('reservations as r')
      .join('units as u', 'u.id', 'r.unit_id')
      .join('projects as p', 'p.id', 'u.project_id')
      .select('r.*', 'u.code as unit_code', 'p.name as project_name')
      .where('r.customer_id', id)
      .orderBy('r.id', 'desc');

    const contracts = await db('contracts as c')
      .join('units as u', 'u.id', 'c.unit_id')
      .join('projects as p', 'p.id', 'u.project_id')
      .select('c.*', 'u.code as unit_code', 'p.name as project_name')
      .where('c.customer_id', id)
      .orderBy('c.id', 'desc');

    res.json({
      customer: serializeCustomer(customer),
      reservations: reservations.map((row: any) => ({
        id: row.id,
        status: row.status,
        unitId: row.unit_id,
        unitCode: row.unit_code,
        projectName: row.project_name,
        depositAmount: Number(row.deposit_amount),
        reservedAt: row.reserved_at,
        expiresAt: row.expires_at,
      })),
      contracts: contracts.map((row: any) => serializeContract(row)),
    });
  }),
);

router.post(
  '/',
  wrap(async (req, res) => {
    const data = customerSchema.parse(req.body);
    const id = await insertReturningId(db, 'customers', {
      name: data.name,
      phone: data.phone,
      email: data.email || null,
      notes: data.notes ?? null,
    });
    const customer = await db('customers').where({ id }).first();
    res.status(201).json({ customer: serializeCustomer(customer) });
  }),
);

router.patch(
  '/:id',
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const data = customerSchema.partial().parse(req.body);
    const existing = await db('customers').where({ id }).first();
    if (!existing) throw new HttpError(404, 'العميل غير موجود');
    await db('customers')
      .where({ id })
      .update({
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.email !== undefined ? { email: data.email || null } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
      });
    const customer = await db('customers').where({ id }).first();
    res.json({ customer: serializeCustomer(customer) });
  }),
);

export default router;
