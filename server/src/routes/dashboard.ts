import { Router } from 'express';
import { db } from '../db/knex';
import { wrap } from '../lib/http';
import { num, round2 } from '../lib/money';
import { addMonths, toDateString, today } from '../lib/dates';

const router = Router();

router.get(
  '/',
  wrap(async (_req, res) => {
    const todayStr = today();

    const unitRows = await db('units').select('status').count('* as total').groupBy('status');
    const units = { total: 0, available: 0, reserved: 0, sold: 0 };
    for (const row of unitRows as any[]) {
      const count = num(row.total);
      units.total += count;
      if (row.status === 'available') units.available = count;
      if (row.status === 'reserved') units.reserved = count;
      if (row.status === 'sold') units.sold = count;
    }

    const contractAgg = await db('contracts')
      .whereNot('status', 'cancelled')
      .select(
        db.raw('COUNT(*) as count'),
        db.raw('COALESCE(SUM(total_price), 0) as total_value'),
        db.raw('COALESCE(SUM(down_payment), 0) as down_payments'),
      )
      .first();

    const installmentAgg = await db('installments as i')
      .join('contracts as c', 'c.id', 'i.contract_id')
      .whereNot('c.status', 'cancelled')
      .select(
        db.raw('COALESCE(SUM(i.paid_amount), 0) as paid'),
        db.raw('COALESCE(SUM(i.amount), 0) as scheduled'),
      )
      .first();

    const overdueAgg = await db('installments as i')
      .join('contracts as c', 'c.id', 'i.contract_id')
      .whereNot('c.status', 'cancelled')
      .where('i.due_date', '<', todayStr)
      .whereRaw('i.paid_amount < i.amount')
      .select(db.raw('COALESCE(SUM(i.amount - i.paid_amount), 0) as overdue'))
      .first();

    const customersCount = num((await db('customers').count('* as total').first())?.total);
    const projectsCount = num((await db('projects').count('* as total').first())?.total);
    const activeReservations = num(
      (await db('reservations').where({ status: 'active' }).count('* as total').first())?.total,
    );

    const totalValue = round2(num(contractAgg?.total_value));
    const downPayments = round2(num(contractAgg?.down_payments));
    const paidInstallments = round2(num(installmentAgg?.paid));
    const collected = round2(downPayments + paidInstallments);
    const overdue = round2(num(overdueAgg?.overdue));

    const upcoming = await db('installments as i')
      .join('contracts as c', 'c.id', 'i.contract_id')
      .join('customers as cu', 'cu.id', 'c.customer_id')
      .join('units as u', 'u.id', 'c.unit_id')
      .select(
        'i.id',
        'i.seq',
        'i.due_date',
        'i.amount',
        'i.paid_amount',
        'c.contract_no',
        'cu.name as customer_name',
        'u.code as unit_code',
      )
      .whereRaw('i.paid_amount < i.amount')
      .whereBetween('i.due_date', [todayStr, addMonths(todayStr, 2)])
      .orderBy('i.due_date')
      .limit(6);

    const recentContracts = await db('contracts as c')
      .join('customers as cu', 'cu.id', 'c.customer_id')
      .join('units as u', 'u.id', 'c.unit_id')
      .join('projects as p', 'p.id', 'u.project_id')
      .select('c.id', 'c.contract_no', 'c.total_price', 'c.created_at', 'cu.name as customer_name', 'u.code as unit_code', 'p.name as project_name')
      .orderBy('c.id', 'desc')
      .limit(5);

    res.json({
      units,
      contracts: {
        count: num(contractAgg?.count),
        totalValue,
        collected,
        outstanding: round2(totalValue - collected),
        overdue,
      },
      customers: customersCount,
      projects: projectsCount,
      reservations: { active: activeReservations },
      upcomingInstallments: upcoming.map((row: any) => ({
        id: row.id,
        seq: row.seq,
        dueDate: toDateString(row.due_date),
        amount: num(row.amount),
        remaining: round2(num(row.amount) - num(row.paid_amount)),
        contractNo: row.contract_no,
        customerName: row.customer_name,
        unitCode: row.unit_code,
      })),
      recentContracts: recentContracts.map((row: any) => ({
        id: row.id,
        contractNo: row.contract_no,
        totalPrice: num(row.total_price),
        customerName: row.customer_name,
        unitCode: row.unit_code,
        projectName: row.project_name,
        createdAt: toDateString(row.created_at),
      })),
    });
  }),
);

export default router;
