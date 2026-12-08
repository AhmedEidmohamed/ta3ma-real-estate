import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/knex';
import { HttpError, wrap } from '../lib/http';
import { toDateString } from '../lib/dates';
import { num } from '../lib/money';
import { insertReturningId } from '../lib/insert';

const router = Router();

const reservationSchema = z.object({
  unitId: z.number().int().positive('الوحدة مطلوبة'),
  customerId: z.number().int().positive('العميل مطلوب'),
  depositAmount: z.number().min(0).optional(),
  reservedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ الحجز غير صحيح').optional(),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ الانتهاء غير صحيح').optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
});

const serializeReservation = (row: any) => ({
  id: row.id,
  status: row.status,
  unitId: row.unit_id,
  unitCode: row.unit_code ?? null,
  unitType: row.unit_type ?? null,
  unitPrice: row.unit_price !== undefined ? num(row.unit_price) : null,
  projectId: row.project_id ?? null,
  projectName: row.project_name ?? null,
  customerId: row.customer_id,
  customerName: row.customer_name ?? null,
  customerPhone: row.customer_phone ?? null,
  depositAmount: num(row.deposit_amount),
  reservedAt: toDateString(row.reserved_at),
  expiresAt: toDateString(row.expires_at),
  notes: row.notes ?? null,
  createdAt: row.created_at ?? null,
});

const baseQuery = () =>
  db('reservations as r')
    .join('units as u', 'u.id', 'r.unit_id')
    .join('projects as p', 'p.id', 'u.project_id')
    .join('customers as cu', 'cu.id', 'r.customer_id')
    .select(
      'r.*',
      'u.code as unit_code',
      'u.type as unit_type',
      'u.price as unit_price',
      'p.id as project_id',
      'p.name as project_name',
      'cu.name as customer_name',
      'cu.phone as customer_phone',
    );

router.get(
  '/',
  wrap(async (req, res) => {
    const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;
    const query = baseQuery().orderBy('r.id', 'desc');
    if (status) query.where('r.status', status);
    const rows = await query;
    res.json({ items: rows.map(serializeReservation), total: rows.length });
  }),
);

router.post(
  '/',
  wrap(async (req, res) => {
    const data = reservationSchema.parse(req.body);

    const created = await db.transaction(async (trx) => {
      const unit = await trx('units').where({ id: data.unitId }).first();
      if (!unit) throw new HttpError(404, 'الوحدة غير موجودة');
      if (unit.status !== 'available') throw new HttpError(409, 'هذه الوحدة غير متاحة للحجز حالياً');

      const customer = await trx('customers').where({ id: data.customerId }).first();
      if (!customer) throw new HttpError(404, 'العميل غير موجود');

      const id = await insertReturningId(trx, 'reservations', {
        unit_id: data.unitId,
        customer_id: data.customerId,
        status: 'active',
        reserved_at: data.reservedAt ?? new Date().toISOString().slice(0, 10),
        expires_at: data.expiresAt ?? null,
        deposit_amount: data.depositAmount ?? 0,
        notes: data.notes ?? null,
      });

      await trx('units').where({ id: data.unitId }).update({ status: 'reserved', updated_at: trx.fn.now() });
      return Number(id);
    });

    const row = await baseQuery().where('r.id', created).first();
    res.status(201).json({ reservation: serializeReservation(row) });
  }),
);

router.post(
  '/:id/cancel',
  wrap(async (req, res) => {
    const id = Number(req.params.id);

    await db.transaction(async (trx) => {
      const reservation = await trx('reservations').where({ id }).first();
      if (!reservation) throw new HttpError(404, 'الحجز غير موجود');
      if (reservation.status !== 'active') throw new HttpError(409, 'لا يمكن إلغاء هذا الحجز');

      await trx('reservations').where({ id }).update({ status: 'cancelled' });
      const unit = await trx('units').where({ id: reservation.unit_id }).first();
      if (unit && unit.status === 'reserved') {
        await trx('units').where({ id: unit.id }).update({ status: 'available', updated_at: trx.fn.now() });
      }
    });

    const row = await baseQuery().where('r.id', id).first();
    res.json({ reservation: serializeReservation(row) });
  }),
);

export default router;
