export interface Hotel {
  hotelId: string;
  name: string;
  price: number;
}

// A hotel plus who offered it, so the user can see where the price came from.
export interface Rate extends Hotel {
  supplier: 'Supplier A' | 'Supplier B';
}

// Every process that must meet on the same queue imports this one name.
export const TASK_QUEUE = 'hotel-search';
