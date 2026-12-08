import { toDateString, toIsoString, today } from './dates';
import { num } from './money';

export type UnitStatus = 'available' | 'reserved' | 'sold';

export function serializeUnit(row: any) {
  return {
    id: row.id,
    projectId: row.project_id,
    projectName: row.project_name ?? null,
    code: row.code,
    type: row.type,
    areaSqm: num(row.area_sqm),
    price: num(row.price),
    status: row.status as UnitStatus,
    floor: row.floor ?? null,
    bedrooms: row.bedrooms ?? null,
    notes: row.notes ?? null,
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

export function serializeCustomer(row: any) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email ?? null,
    notes: row.notes ?? null,
    createdAt: toIsoString(row.created_at),
  };
}

export function installmentStatus(dueDate: string | null, amount: number, paidAmount: number): string {
  if (paidAmount >= amount - 0.005) return 'paid';
  if (dueDate && dueDate < today()) return 'overdue';
  return paidAmount > 0 ? 'partial' : 'pending';
}

export function serializeInstallment(row: any) {
  const amount = num(row.amount);
  const paidAmount = num(row.paid_amount);
  const dueDate = toDateString(row.due_date);
  return {
    id: row.id,
    seq: row.seq,
    dueDate,
    amount,
    paidAmount,
    paidAt: toDateString(row.paid_at),
    remaining: Math.round((amount - paidAmount) * 100) / 100,
    status: installmentStatus(dueDate, amount, paidAmount),
  };
}

export function serializeContract(row: any, installments?: any[]) {
  const totalPrice = num(row.total_price);
  const downPayment = num(row.down_payment);
  const paidInstallments = (installments ?? []).reduce((sum, i) => sum + num(i.paid_amount), 0);
  const scheduled = (installments ?? []).reduce((sum, i) => sum + num(i.amount), 0);
  const overdue = (installments ?? [])
    .filter((i) => num(i.paid_amount) < num(i.amount) && toDateString(i.due_date)! < today())
    .reduce((sum, i) => sum + (num(i.amount) - num(i.paid_amount)), 0);

  return {
    id: row.id,
    contractNo: row.contract_no,
    reservationId: row.reservation_id ?? null,
    unitId: row.unit_id,
    unitCode: row.unit_code ?? null,
    projectName: row.project_name ?? null,
    customerId: row.customer_id,
    customerName: row.customer_name ?? null,
    customerPhone: row.customer_phone ?? null,
    totalPrice,
    downPayment,
    months: row.months,
    startDate: toDateString(row.start_date),
    status: row.status,
    notes: row.notes ?? null,
    createdAt: toIsoString(row.created_at),
    installmentsTotal: Math.round(scheduled * 100) / 100,
    paidTotal: Math.round((downPayment + paidInstallments) * 100) / 100,
    collected: Math.round((downPayment + paidInstallments) * 100) / 100,
    outstanding: Math.round((totalPrice - downPayment - paidInstallments) * 100) / 100,
    overdueAmount: Math.round(overdue * 100) / 100,
    installments: installments ? installments.map(serializeInstallment) : undefined,
  };
}
