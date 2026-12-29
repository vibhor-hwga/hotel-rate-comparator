// Plain, deterministic logic: safe to call from a workflow, easy to test.
import type { Hotel, Rate, SupplierName, SupplierQuote } from './types';

/** A supplier's best offer, or "empty" if it has no hotels. */
export function quoteFrom(supplier: SupplierName, hotels: Hotel[]): SupplierQuote {
  if (hotels.length === 0) return { supplier, status: 'empty' };
  const hotel = hotels.reduce((best, next) => (next.price < best.price ? next : best));
  return { supplier, status: 'quoted', hotel };
}

/** The cheapest offer. On a tie the earlier quote wins, so pass Supplier A first. */
export function cheapestRate(quotes: SupplierQuote[]): Rate | null {
  let best: Rate | null = null;
  for (const quote of quotes) {
    if (quote.status !== 'quoted') continue;
    if (!best || quote.hotel.price < best.price) {
      best = { ...quote.hotel, supplier: quote.supplier };
    }
  }
  return best;
}
