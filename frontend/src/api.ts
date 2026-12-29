export interface SearchInput {
  city: string;
  checkIn: string;
  checkOut: string;
}

export interface Hotel {
  hotelId: string;
  name: string;
  price: number;
}

export interface Rate extends Hotel {
  supplier: string;
}

export type SupplierQuote =
  | { supplier: string; status: 'quoted'; hotel: Hotel }
  | { supplier: string; status: 'empty' | 'failed' | 'timeout' };

export interface SearchResult {
  hotel: Rate | null; // null when no hotels were found
  suppliers: SupplierQuote[];
}

const FALLBACK_ERROR = 'Something went wrong. Please try again.';

export async function searchHotels(
  input: SearchInput,
  signal: AbortSignal,
): Promise<SearchResult> {
  let res: Response;
  try {
    res = await fetch('/api/search-hotels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal,
    });
  } catch (err) {
    if (signal.aborted) throw err;
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  // A proxy in between may answer with something that is not JSON.
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new Error(body?.error ?? FALLBACK_ERROR);
  return body;
}
