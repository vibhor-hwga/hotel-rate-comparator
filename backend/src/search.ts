// CLIENT for the terminal: starts a workflow and waits for its result.
// Usage: npm run search -- Delhi [checkIn] [checkOut]
// Press Ctrl+C while it is waiting to cancel the workflow.
import { randomUUID } from 'node:crypto';
import { CancelledFailure, Client, Connection, WorkflowFailedError } from '@temporalio/client';
import { TASK_QUEUE } from './types';
import { searchHotels } from './workflows';

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

async function main() {
  const [city = 'Delhi', checkIn = daysFromNow(7), checkOut = daysFromNow(8)] =
    process.argv.slice(2);
  const connection = await Connection.connect(); // localhost:7233 by default
  try {
    const client = new Client({ connection });
    const handle = await client.workflow.start(searchHotels, {
      taskQueue: TASK_QUEUE,
      workflowId: `hotel-search-${randomUUID()}`,
      args: [{ city, checkIn, checkOut }],
    });
    console.log(`Started ${handle.workflowId}`);

    // cancel() is a request: the workflow gets to stop itself cleanly.
    process.once('SIGINT', () => {
      console.log('\nCancelling...');
      handle.cancel().catch((err) => console.error('Could not cancel:', err.message));
    });

    const { hotel, suppliers } = await handle.result();
    console.log('Result:', hotel ?? 'No hotels found');
    console.log('Suppliers:', suppliers);
  } catch (err) {
    if (!(err instanceof WorkflowFailedError)) throw err;
    if (err.cause instanceof CancelledFailure) {
      console.log('Search cancelled');
    } else {
      console.error('Search failed:', err.cause?.message ?? err.message);
      process.exitCode = 1;
    }
  } finally {
    await connection.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
