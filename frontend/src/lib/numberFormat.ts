export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function formatFiniteNumber(
  value: unknown,
  digits = 2,
  fallback = 'N/A'
): string {
  return isFiniteNumber(value) ? value.toFixed(digits) : fallback;
}

export function formatCurrencyInr(
  value: unknown,
  digits = 2,
  fallback = 'N/A'
): string {
  return isFiniteNumber(value) ? `₹${value.toFixed(digits)}` : fallback;
}
