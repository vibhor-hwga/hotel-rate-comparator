// CLIENT: starts a workflow and waits for its result. The API will do this later.
import { randomUUID } from 'node:crypto';
import { Client, Connection } from '@temporalio/client';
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
    console.log('Result:', (await handle.result()) ?? 'No hotels found');
  } finally {
    await connection.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
