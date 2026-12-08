import { addMonths } from './dates';
import { round2 } from './money';

/**
 * Splits the remaining amount over the months, putting any rounding remainder
 * in the last installment. The first installment is due one month after the start date.
 */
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
