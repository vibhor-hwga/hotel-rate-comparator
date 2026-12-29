// The assignment's scenarios, run by a real worker on a real (temporary)
// Temporal server. Only the suppliers are scripted.
// The first run downloads the Temporal dev server.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { after, before, describe, test } from 'node:test';
import { Context } from '@temporalio/activity';
import {
  ApplicationFailure,
  CancelledFailure,
  WorkflowFailedError,
  type WorkflowHandle,
} from '@temporalio/client';
import { TestWorkflowEnvironment } from '@temporalio/testing';
import {
  bundleWorkflowCode,
  DefaultLogger,
  Runtime,
  Worker,
  type WorkflowBundleWithSourceMap,
} from '@temporalio/worker';
import * as realActivities from './activities';
import { createApp } from './app';
import { createSuppliers } from './suppliers';
import { TASK_QUEUE, type Hotel } from './types';
import { searchHotels } from './workflows';

const input = { city: 'Delhi', checkIn: '2030-01-10', checkOut: '2030-01-12' };
const hotel = (price: number): Hotel => ({ hotelId: `H${price}`, name: 'Hotel', price });

let env: TestWorkflowEnvironment;
let workflowBundle: WorkflowBundleWithSourceMap;

before(
  async () => {
    const logger = new DefaultLogger('ERROR'); // hide expected warnings
    Runtime.install({ logger });
    [env, workflowBundle] = await Promise.all([
      TestWorkflowEnvironment.createLocal(),
      bundleWorkflowCode({ workflowsPath: require.resolve('./workflows'), logger }),
    ]);
  },
  { timeout: 120_000 },
);

after(() => env?.teardown());

// --- Scripted suppliers -----------------------------------------------------

type Supplier = () => Promise<Hotel[]>;

const offers =
  (...prices: number[]): Supplier =>
  async () =>
    prices.map(hotel);

/** Fails the first `times` attempts, then offers a hotel. Counts its attempts. */
function failsThenOffers(times: number, price: number) {
  const supplier = async () => {
    supplier.attempts = Context.current().info.attempt;
    if (supplier.attempts <= times) throw new Error('Simulated failure');
    return [hotel(price)];
  };
  supplier.attempts = 0;
  return supplier;
}

const alwaysFails = () => failsThenOffers(Infinity, 0);

/** Never answers. Records when it starts and when Temporal cancels it. */
function neverAnswers() {
  const started = Promise.withResolvers<void>();
  const cancelled = Promise.withResolvers<void>();
  const supplier = async (): Promise<Hotel[]> => {
    const context = Context.current();
    started.resolve();
    const heartbeat = setInterval(() => context.heartbeat(), 200);
    try {
      return await context.cancelled; // only ever rejects
    } finally {
      clearInterval(heartbeat);
      cancelled.resolve();
    }
  };
  return Object.assign(supplier, { started: started.promise, cancelled: cancelled.promise });
}

// --- Running a search -------------------------------------------------------

type Handle = WorkflowHandle<typeof searchHotels>;

/** Runs `check` against a search whose suppliers are A and B. */
async function withSearch<T>(a: Supplier, b: Supplier, check: (handle: Handle) => Promise<T>) {
  const taskQueue = randomUUID(); // keeps tests apart
  const worker = await Worker.create({
    connection: env.nativeConnection,
    taskQueue,
    workflowBundle,
    activities: { fetchSupplierA: a, fetchSupplierB: b },
  });
  return worker.runUntil(async () =>
    check(
      await env.client.workflow.start(searchHotels, {
        taskQueue,
        workflowId: randomUUID(),
        args: [input],
        workflowExecutionTimeout: '30s',
      }),
    ),
  );
}

const search = (a: Supplier, b: Supplier) => withSearch(a, b, (handle) => handle.result());

function isBothFailed(err: unknown) {
  assert.ok(err instanceof WorkflowFailedError);
  assert.ok(err.cause instanceof ApplicationFailure);
  assert.equal(err.cause.type, 'AllSuppliersFailed');
  return true;
}

function isCancelled(err: unknown) {
  assert.ok(err instanceof WorkflowFailedError);
  assert.ok(err.cause instanceof CancelledFailure);
  return true;
}

// --- Scenarios --------------------------------------------------------------

describe('basic scenarios', { concurrency: true, timeout: 60_000 }, () => {
  test('Supplier A is cheaper: returns A', async () => {
    assert.deepEqual(await search(offers(300, 100), offers(200)), {
      hotel: { ...hotel(100), supplier: 'Supplier A' },
      suppliers: [
        { supplier: 'Supplier A', status: 'quoted', hotel: hotel(100) },
        { supplier: 'Supplier B', status: 'quoted', hotel: hotel(200) },
      ],
    });
  });

  test('Supplier B is cheaper: returns B', async () => {
    const { hotel: best } = await search(offers(300), offers(200));
    assert.deepEqual(best, { ...hotel(200), supplier: 'Supplier B' });
  });

  test('both have the same rate: returns A', async () => {
    assert.equal((await search(offers(100), offers(100))).hotel?.supplier, 'Supplier A');
  });

  test('A fails, B succeeds: returns B', async () => {
    const { hotel: best, suppliers } = await search(alwaysFails(), offers(200));
    assert.equal(best?.supplier, 'Supplier B');
    assert.deepEqual(suppliers[0], { supplier: 'Supplier A', status: 'failed' });
  });

  test('A succeeds, B fails: returns A', async () => {
    assert.equal((await search(offers(200), alwaysFails())).hotel?.supplier, 'Supplier A');
  });

  test('both fail: returns an error after three attempts each', async () => {
    const [a, b] = [alwaysFails(), alwaysFails()];
    await assert.rejects(search(a, b), isBothFailed);
    assert.deepEqual([a.attempts, b.attempts], [3, 3]);
  });

  test('one is empty: returns the other', async () => {
    assert.equal((await search(offers(), offers(200))).hotel?.supplier, 'Supplier B');
    assert.equal((await search(offers(200), offers())).hotel?.supplier, 'Supplier A');
  });

  test('both are empty: returns no hotel, meaning "No hotels found"', async () => {
    assert.deepEqual(await search(offers(), offers()), {
      hotel: null,
      suppliers: [
        { supplier: 'Supplier A', status: 'empty' },
        { supplier: 'Supplier B', status: 'empty' },
      ],
    });
  });
});

describe('advanced scenarios', { concurrency: true, timeout: 60_000 }, () => {
  test('one takes over 5s: cancels it and returns the other', async () => {
    const slow = neverAnswers();
    await withSearch(slow, offers(200), async (handle) => {
      const startedAt = Date.now();
      const { hotel: best, suppliers } = await handle.result();
      assert.equal(best?.supplier, 'Supplier B');
      assert.deepEqual(suppliers[0], { supplier: 'Supplier A', status: 'timeout' });
      const seconds = (Date.now() - startedAt) / 1000;
      assert.ok(seconds > 4 && seconds < 8, `took ${seconds}s, expected about 5s`);
      await slow.cancelled; // checked before the worker stops, which also cancels
    });
  });

  test('both take over 5s: cancels both and returns an error', async () => {
    const [a, b] = [neverAnswers(), neverAnswers()];
    await withSearch(a, b, async (handle) => {
      await assert.rejects(handle.result(), isBothFailed);
      await Promise.all([a.cancelled, b.cancelled]);
    });
  });

  test('A fails twice, then succeeds: uses its result', async () => {
    const flaky = failsThenOffers(2, 100);
    assert.equal((await search(flaky, offers(200))).hotel?.supplier, 'Supplier A');
    assert.equal(flaky.attempts, 3);
  });

  test('user cancels midway: stops as cancelled, not failed', async () => {
    const [a, b] = [neverAnswers(), neverAnswers()];
    await withSearch(a, b, async (handle) => {
      await Promise.all([a.started, b.started]);
      await handle.cancel();
      await assert.rejects(handle.result(), isCancelled);
      assert.equal((await handle.describe()).status.name, 'CANCELLED');
      await Promise.all([a.cancelled, b.cancelled]);
    });
  });
});

test('the whole stack: API, workflow, activities and suppliers', { timeout: 60_000 }, async () => {
  const suppliers = createSuppliers().listen(0, '127.0.0.1');
  const api = createApp(env.client).listen(0, '127.0.0.1');
  await Promise.all([once(suppliers, 'listening'), once(api, 'listening')]);
  const urlOf = (server: typeof api) =>
    `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.SUPPLIER_URL = urlOf(suppliers);

  try {
    const worker = await Worker.create({
      connection: env.nativeConnection,
      taskQueue: TASK_QUEUE,
      workflowBundle,
      activities: realActivities,
    });
    await worker.runUntil(async () => {
      const res = await fetch(`${urlOf(api)}/api/search-hotels`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      assert.equal(res.status, 200);
      const { hotel: best, suppliers: quotes } = await res.json();
      assert.deepEqual(best, {
        hotelId: 'B-DEL-1',
        name: 'The Imperial',
        price: 17200,
        supplier: 'Supplier B',
      });
      assert.equal(quotes[0].hotel.price, 18500); // Supplier A's best offer
    });
  } finally {
    for (const server of [api, suppliers]) {
      server.closeAllConnections();
      server.close();
    }
  }
});
