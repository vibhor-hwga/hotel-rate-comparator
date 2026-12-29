// ACTIVITIES: do the work. Network calls are allowed, and so is failing.
import { Context } from '@temporalio/activity';
import type { Hotel, SearchInput } from './types';

async function fetchHotels(supplier: 'A' | 'B', input: SearchInput): Promise<Hotel[]> {
  const context = Context.current();
  const query = new URLSearchParams({ ...input });
  const baseUrl = process.env.SUPPLIER_URL ?? 'http://127.0.0.1:4000';
  const url = `${baseUrl}/supplier${supplier}/hotels?${query}`;

  // Tell Temporal "still alive". The reply carries any cancellation request.
  const heartbeat = setInterval(() => context.heartbeat(), 500);
  try {
    // On cancellation this signal aborts the HTTP request itself.
    const res = await fetch(url, { signal: context.cancellationSignal });
    // Throwing tells Temporal this attempt failed, so it can retry.
    if (!res.ok) throw new Error(`Supplier ${supplier} returned ${res.status}`);
    return (await res.json()) as Hotel[];
  } finally {
    clearInterval(heartbeat);
  }
}

// Two separate activities, so each has its own retries and its own history.
export async function fetchSupplierA(input: SearchInput): Promise<Hotel[]> {
  return fetchHotels('A', input);
}

export async function fetchSupplierB(input: SearchInput): Promise<Hotel[]> {
  return fetchHotels('B', input);
}
