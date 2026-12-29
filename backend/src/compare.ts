// Plain, deterministic logic: safe to call from a workflow, easy to test.
import type { Hotel, Rate } from './types';

export function cheapestRate(fromA: Hotel[], fromB: Hotel[]): Rate | null {
  const rates: Rate[] = [
    ...fromA.map((hotel) => ({ ...hotel, supplier: 'Supplier A' as const })),
    ...fromB.map((hotel) => ({ ...hotel, supplier: 'Supplier B' as const })),
  ];
  if (rates.length === 0) return null;
  // A's rates come first and "<" is strict, so Supplier A wins a tie.
  return rates.reduce((best, rate) => (rate.price < best.price ? rate : best));
}
