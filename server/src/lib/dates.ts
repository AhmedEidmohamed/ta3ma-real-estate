const pad = (value: number): string => String(value).padStart(2, '0');

/** Today's date as YYYY-MM-DD in local time. */
export function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Adds whole months to a YYYY-MM-DD string, clamping the day to the month's last day. */
export function addMonths(dateStr: string, months: number): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const base = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDay);
  return `${base.getUTCFullYear()}-${pad(base.getUTCMonth() + 1)}-${pad(clampedDay)}`;
}

/** Normalizes a date-ish value (Date from Postgres, string from SQLite) to YYYY-MM-DD. */
export function toDateString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

/** Normalizes a timestamp-ish value to an ISO string. */
export function toIsoString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(String(value).replace(' ', 'T'));
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}
