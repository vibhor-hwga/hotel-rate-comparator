export interface SearchInput {
  city: string;
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD
}

export interface Hotel {
  hotelId: string;
  name: string;
  price: number; // per night
}

export type SupplierName = 'Supplier A' | 'Supplier B';

// A hotel plus who offered it, so the user can see where the price came from.
export interface Rate extends Hotel {
  supplier: SupplierName;
}

// How one supplier did in a search.
export type SupplierQuote =
  | { supplier: SupplierName; status: 'quoted'; hotel: Hotel } // its cheapest hotel
  | { supplier: SupplierName; status: 'empty' | 'failed' | 'timeout' };

export interface SearchResult {
  hotel: Rate | null; // null when no hotels were found
  suppliers: SupplierQuote[];
}

// Every process that must meet on the same queue imports this one name.
export const TASK_QUEUE = 'hotel-search';
