/** Rounds to two decimals, the unit the ERP stores money in. */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Coerces a database numeric (string on Postgres, number on SQLite) to a number. */
export function num(value: unknown): number {
  if (value === null || value === undefined) return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
