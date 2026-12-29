// ACTIVITIES: do the work. Network calls are allowed, and so is failing.
import type { Hotel } from './types';

export async function fetchSupplierA(city: string): Promise<Hotel[]> {
  const url = `http://127.0.0.1:4000/supplierA/hotels?city=${encodeURIComponent(city)}`;
  const res = await fetch(url);
  // Throwing tells Temporal this attempt failed, so it can retry.
  if (!res.ok) throw new Error(`Supplier A returned ${res.status}`);
  return (await res.json()) as Hotel[];
}
