export interface Hotel {
  hotelId: string;
  name: string;
  price: number;
}

// Every process that must meet on the same queue imports this one name.
export const TASK_QUEUE = 'hotel-search';
