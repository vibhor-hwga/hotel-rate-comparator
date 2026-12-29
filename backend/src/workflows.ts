// WORKFLOWS: decide what happens. No network, files or databases in here.
import { ApplicationFailure, proxyActivities } from '@temporalio/workflow';
// "import type" matters: we need the activity signatures, not their code.
import type * as activities from './activities';
import { cheapestRate } from './compare';
import type { Rate } from './types';

const { fetchSupplierA, fetchSupplierB } = proxyActivities<typeof activities>({
  startToCloseTimeout: '5s', // limit for EACH attempt
  retry: { maximumAttempts: 3 },
});

export async function searchHotels(city: string): Promise<Rate | null> {
  // Both calls start now. allSettled waits for both and never throws, so one
  // failing supplier cannot sink the search (Promise.all would let it).
  const [a, b] = await Promise.allSettled([fetchSupplierA(city), fetchSupplierB(city)]);

  // "Nobody answered" is an error. "Nobody has rooms" (null) is a normal result.
  if (a.status === 'rejected' && b.status === 'rejected') {
    throw ApplicationFailure.nonRetryable('Both suppliers failed', 'AllSuppliersFailed');
  }

  return cheapestRate(
    a.status === 'fulfilled' ? a.value : [],
    b.status === 'fulfilled' ? b.value : [],
  );
}
