// WORKER: the process that actually runs workflow and activity code.
import { Worker } from '@temporalio/worker';
import * as activities from './activities';
import { TASK_QUEUE } from './types';

async function main() {
  const worker = await Worker.create({
    workflowsPath: require.resolve('./workflows'), // bundled into a sandbox
    activities, // run as ordinary Node code
    taskQueue: TASK_QUEUE,
  });
  await worker.run(); // keeps polling the queue until stopped
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
