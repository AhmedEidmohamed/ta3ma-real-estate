import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/knex';
import { HttpError, wrap } from '../lib/http';
import { addMonths, toDateString, today } from '../lib/dates';
import { num, round2 } from '../lib/money';
import { serializeContract, serializeInstallment } from '../lib/serialize';

const router = Router();

const contractSchema = z
  .object({
    reservationId: z.number().int().positive().optional(),
    unitId: z.number().int().positive().optional(),
    customerId: z.number().int().positive().optional(),
    totalPrice: z.number().positive('إجمالي السعر مطلوب').optional(),
    downPayment: z.number().min(0, 'الدفعة المقدمة لا يمكن أن تكون سالبة').default(0),
    months: z.number().int().min(1, 'عدد الأشهر يجب أن يكون 1 على الأقل').max(120, 'عدد الأشهر كبير جداً'),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ البداية غير صحيح').optional(),
    notes: z.string().max(2000).optional().nullable(),
  })
  .refine((data) => Boolean(data.reservationId) || Boolean(data.unitId && data.customerId), {
    message: 'يجب تحديد الحجز أو الوحدة والعميل',
    path: ['reservationId'],
  });

/** Splits the remaining amount over the months, putting any rounding remainder in the last installment. */
export function buildSchedule(totalPrice: number, downPayment: number, months: number, startDate: string) {
  const remaining = round2(totalPrice - downPayment);
  const base = Math.floor((remaining / months) * 100) / 100;
  const rows: { seq: number; due_date: string; amount: number }[] = [];
  let allocated = 0;
  for (let seq = 1; seq <= months; seq += 1) {
    const amount = seq === months ? round2(remaining - allocated) : base;
    allocated = round2(allocated + amount);
    rows.push({ seq, due_date: addMonths(startDate, seq), amount });
  }
  return rows;
}

const listQuery = () =>
  db('contracts as c')
    .join('units as u', 'u.id', 'c.unit_id')
    .join('projects as p', 'p.id', 'u.project_id')
    .join('customers as cu', 'cu.id', 'c.customer_id')
    .select(
      'c.*',
      'u.code as unit_code',
      'p.name as project_name',
      'cu.name as customer_name',
      'cu.phone as customer_phone',
    );

async function loadInstallments(contractId: number) {
  return db('installments').where({ contract_id: contractId }).orderBy('seq');
}

router.get(
  '/',
  wrap(async (req, res) => {
    const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;
    const query = listQuery().orderBy('c.id', 'desc');
    if (status) query.where('c.status', status);
    const rows = await query;

    const allInstallments = rows.length
      ? await db('installments').whereIn(
          'contract_id',
          rows.map((row: any) => row.id),
        )
      : [];
    const grouped = new Map<number, any[]>();
    for (const installment of allInstallments as any[]) {
      const list = grouped.get(installment.contract_id) ?? [];
      list.push(installment);
      grouped.set(installment.contract_id, list);
    }

    res.json({ items: rows.map((row: any) => serializeContract(row, grouped.get(row.id) ?? [])), total: rows.length });
  }),
);

router.get(
  '/:id',
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const row = await listQuery().where('c.id', id).first();
    if (!row) throw new HttpError(404, 'العقد غير موجود');
    const installments = await loadInstallments(id);
    res.json({ contract: serializeContract(row, installments) });
  }),
);

router.post(
  '/',
  wrap(async (req, res) => {
    const data = contractSchema.parse(req.body);
    const startDate = data.startDate ?? today();

    const contractId = await db.transaction(async (trx) => {
      let unitId = data.unitId;
      let customerId = data.customerId;
      let reservationId: number | null = null;

      if (data.reservationId) {
        const reservation = await trx('reservations').where({ id: data.reservationId }).first();
        if (!reservation) throw new HttpError(404, 'الحجز غير موجود');
        if (reservation.status !== 'active') throw new HttpError(409, 'هذا الحجز غير نشط');
        reservationId = reservation.id;
        unitId = reservation.unit_id;
        customerId = reservation.customer_id;
      }

      const unit = await trx('units').where({ id: unitId }).first();
      if (!unit) throw new HttpError(404, 'الوحدة غير موجودة');
      if (unit.status === 'sold') throw new HttpError(409, 'هذه الوحدة مبيعة بالفعل');

      const customer = await trx('customers').where({ id: customerId }).first();
      if (!customer) throw new HttpError(404, 'العميل غير موجود');

      const totalPrice = round2(data.totalPrice ?? num(unit.price));
      const downPayment = round2(data.downPayment);
      if (downPayment > totalPrice) throw new HttpError(400, 'الدفعة المقدمة أكبر من إجمالي السعر');
      if (round2(totalPrice - downPayment) <= 0) throw new HttpError(400, 'يجب أن يتبقى مبلغ للتقسيط بعد الدفعة المقدمة');

      const maxRow = await trx('contracts').max('id as maxId').first();
      const nextNumber = num(maxRow?.maxId) + 1;
      const contractNo = `C-${startDate.slice(0, 4)}-${String(nextNumber).padStart(4, '0')}`;

      const [newId] = await trx('contracts').insert({
        contract_no: contractNo,
        reservation_id: reservationId,
        unit_id: unitId,
        customer_id: customerId,
        total_price: totalPrice,
        down_payment: downPayment,
        months: data.months,
        start_date: startDate,
        status: 'active',
        notes: data.notes ?? null,
      });

      const schedule = buildSchedule(totalPrice, downPayment, data.months, startDate);
      await trx('installments').insert(
        schedule.map((row) => ({
          contract_id: Number(newId),
          seq: row.seq,
          due_date: row.due_date,
          amount: row.amount,
          paid_amount: 0,
          paid_at: null,
        })),
      );

      await trx('units').where({ id: unitId }).update({ status: 'sold', updated_at: trx.fn.now() });
      if (reservationId) {
        await trx('reservations').where({ id: reservationId }).update({ status: 'converted' });
      }

      return Number(newId);
    });

    const row = await listQuery().where('c.id', contractId).first();
    const installments = await loadInstallments(contractId);
    res.status(201).json({ contract: serializeContract(row, installments) });
  }),
);

const paymentSchema = z.object({
  amount: z.number().positive('المبلغ يجب أن يكون أكبر من صفر').optional(),
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ السداد غير صحيح').optional(),
});

router.post(
  '/:id/installments/:installmentId/pay',
  wrap(async (req, res) => {
    const contractId = Number(req.params.id);
    const installmentId = Number(req.params.installmentId);
    const data = paymentSchema.parse(req.body ?? {});

    await db.transaction(async (trx) => {
      const installment = await trx('installments').where({ id: installmentId, contract_id: contractId }).first();
      if (!installment) throw new HttpError(404, 'القسط غير موجود');

      const remaining = round2(num(installment.amount) - num(installment.paid_amount));
      if (remaining <= 0) throw new HttpError(409, 'هذا القسط مسدد بالفعل');

      const amount = round2(data.amount ?? remaining);
      if (amount > remaining) throw new HttpError(400, 'المبلغ أكبر من المتبقي على القسط');

      const newPaid = round2(num(installment.paid_amount) + amount);
      await trx('installments')
        .where({ id: installmentId })
        .update({
          paid_amount: newPaid,
          paid_at: newPaid >= num(installment.amount) - 0.005 ? data.paidAt ?? today() : toDateString(installment.paid_at),
        });
    });

    const row = await listQuery().where('c.id', contractId).first();
    const installments = await loadInstallments(contractId);
    res.json({ contract: serializeContract(row, installments) });
  }),
);

export default router;
