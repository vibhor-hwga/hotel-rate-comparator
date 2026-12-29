// WORKFLOWS: decide what happens. No network, files or databases in here.
import {
  ApplicationFailure,
  CancellationScope,
  CancelledFailure,
  isCancellation,
  proxyActivities,
} from '@temporalio/workflow';
// "import type" matters: we need the activity signatures, not their code.
import type * as activities from './activities';
import { cheapestRate, quoteFrom } from './compare';
import type { Hotel, SearchInput, SearchResult, SupplierName, SupplierQuote } from './types';

// How long the user waits for suppliers in total, retries included.
const SUPPLIER_DEADLINE = '5s';

const { fetchSupplierA, fetchSupplierB } = proxyActivities<typeof activities>({
  // Safety net for one attempt. The deadline above normally ends it first.
  startToCloseTimeout: '10s',
  // The activity must check in this often. Its check-ins are also how it
  // finds out that it was cancelled.
  heartbeatTimeout: '2s',
  retry: { maximumAttempts: 3 },
});

export async function searchHotels(input: SearchInput): Promise<SearchResult> {
  // Both calls start now. At the deadline, the scope cancels whichever is still
  // running; allSettled keeps the answer we already have.
  const [a, b] = await CancellationScope.withTimeout(SUPPLIER_DEADLINE, () =>
    Promise.allSettled([fetchSupplierA(input), fetchSupplierB(input)]),
  );

  // allSettled also swallows the user's own cancellation, so check for it here.
  // This looks at the whole workflow, not at the deadline scope above.
  if (CancellationScope.current().consideredCancelled) {
    throw new CancelledFailure('Search cancelled');
  }

  // "Nobody answered" is an error. "Nobody has rooms" is a normal result.
  if (a.status === 'rejected' && b.status === 'rejected') {
    throw ApplicationFailure.nonRetryable('Both suppliers failed', 'AllSuppliersFailed');
  }

  const suppliers = [toQuote('Supplier A', a), toQuote('Supplier B', b)];
  return { hotel: cheapestRate(suppliers), suppliers };
}

function toQuote(supplier: SupplierName, outcome: PromiseSettledResult<Hotel[]>): SupplierQuote {
  if (outcome.status === 'fulfilled') return quoteFrom(supplier, outcome.value);
  // The user did not cancel (checked above), so a cancelled call hit the deadline.
  return { supplier, status: isCancellation(outcome.reason) ? 'timeout' : 'failed' };
}
