// CLIENT: starts a workflow and waits for its result. The API will do this later.
// Press Ctrl+C while it is waiting to cancel the workflow.
import { randomUUID } from 'node:crypto';
import { CancelledFailure, Client, Connection, WorkflowFailedError } from '@temporalio/client';
import { TASK_QUEUE } from './types';
import { searchHotels } from './workflows';

async function main() {
  const city = process.argv[2] ?? 'Delhi';
  const connection = await Connection.connect(); // localhost:7233 by default
  try {
    const client = new Client({ connection });
    const handle = await client.workflow.start(searchHotels, {
      taskQueue: TASK_QUEUE,
      workflowId: `hotel-search-${randomUUID()}`,
      args: [city],
    });
    console.log(`Started ${handle.workflowId}`);

    // cancel() is a request: the workflow gets to stop itself cleanly.
    process.once('SIGINT', () => {
      console.log('\nCancelling...');
      handle.cancel().catch((err) => console.error('Could not cancel:', err.message));
    });

    console.log('Result:', (await handle.result()) ?? 'No hotels found');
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
