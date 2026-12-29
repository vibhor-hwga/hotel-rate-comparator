// ACTIVITIES: do the work. Network calls are allowed, and so is failing.
import type { Hotel } from './types';

async function fetchHotels(supplier: 'A' | 'B', city: string): Promise<Hotel[]> {
  const url = `http://127.0.0.1:4000/supplier${supplier}/hotels?city=${encodeURIComponent(city)}`;
  const res = await fetch(url);
  // Throwing tells Temporal this attempt failed, so it can retry.
  if (!res.ok) throw new Error(`Supplier ${supplier} returned ${res.status}`);
  return (await res.json()) as Hotel[];
}

// Two separate activities, so each has its own retries and its own history.
export async function fetchSupplierA(city: string): Promise<Hotel[]> {
  return fetchHotels('A', city);
}

export async function fetchSupplierB(city: string): Promise<Hotel[]> {
  return fetchHotels('B', city);
}
