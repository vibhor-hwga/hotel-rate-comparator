// WORKFLOWS: decide what happens. No network, files or databases in here.
import { proxyActivities } from '@temporalio/workflow';
// "import type" matters: we need the activity signatures, not their code.
import type * as activities from './activities';
import type { Hotel } from './types';

const { fetchSupplierA } = proxyActivities<typeof activities>({
  startToCloseTimeout: '5s', // limit for EACH attempt
  retry: { maximumAttempts: 3 },
});

export async function searchHotels(city: string): Promise<Hotel | null> {
  const hotels = await fetchSupplierA(city);
  if (hotels.length === 0) return null;
  return hotels.reduce((best, hotel) => (hotel.price < best.price ? hotel : best));
}
