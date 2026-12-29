// The web API. It holds no search logic: it starts a workflow, waits for it,
// and turns the outcome into an HTTP response.
import { randomUUID } from 'node:crypto';
import {
  ApplicationFailure,
  CancelledFailure,
  TimeoutFailure,
  WorkflowFailedError,
  type Client,
  type WorkflowHandle,
} from '@temporalio/client';
import express, { type ErrorRequestHandler } from 'express';
import { TASK_QUEUE } from './types';
import { validateSearch } from './validate';
import { searchHotels } from './workflows';

function toHttpError(err: unknown): { status: number; error: string } {
  if (err instanceof WorkflowFailedError) {
    const { cause } = err;
    if (cause instanceof ApplicationFailure && cause.type === 'AllSuppliersFailed') {
      return { status: 502, error: 'Both hotel suppliers are unavailable. Please try again.' };
    }
    if (cause instanceof TimeoutFailure) {
      return { status: 504, error: 'The search took too long. Please try again.' };
    }
    if (cause instanceof CancelledFailure) {
      return { status: 409, error: 'The search was cancelled.' };
    }
    return { status: 500, error: 'Something went wrong. Please try again.' };
  }
  // Anything else means we could not talk to Temporal at all.
  return { status: 503, error: 'Search is temporarily unavailable. Please try again.' };
}

// The client is passed in so tests can supply their own.
export function createApp(client: Client) {
  const app = express();
  app.use(express.json());

  app.post('/api/search-hotels', async (req, res) => {
    const search = validateSearch(req.body);
    if ('error' in search) {
      res.status(400).json({ error: search.error });
      return;
    }

    let handle: WorkflowHandle<typeof searchHotels> | undefined;
    let callerLeft = false;
    const cancel = () =>
      handle?.cancel().catch((err) => console.error('Could not cancel search:', err));

    // "close" before we finish replying means the user gave up or left the page.
    res.on('close', () => {
      if (res.writableFinished) return;
      callerLeft = true;
      cancel();
    });

    try {
      // Without a deadline, the client keeps retrying while Temporal is down.
      handle = await client.withDeadline(Date.now() + 5_000, () =>
        client.workflow.start(searchHotels, {
          taskQueue: TASK_QUEUE,
          workflowId: `hotel-search-${randomUUID()}`,
          args: [search.input],
          // If no worker is running, give up instead of waiting forever.
          workflowExecutionTimeout: '15s',
        }),
      );
      if (callerLeft) cancel(); // they left while the workflow was starting

      const result = await handle.result();
      res.json(result.hotel ? result : { ...result, message: 'No hotels found' });
    } catch (err) {
      if (callerLeft) return; // nobody is listening any more
      const { status, error } = toHttpError(err);
      console.error(`Search failed (${status}):`, err);
      res.status(status).json({ error });
    }
  });

  // Express reports a malformed JSON body here.
  const onError: ErrorRequestHandler = (err, _req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Something went wrong.' : 'Invalid request.' });
  };
  app.use(onError);

  return app;
}
