// The web API with a stand-in Temporal client, so every outcome can be forced.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, mock, test } from 'node:test';
import {
  ApplicationFailure,
  CancelledFailure,
  TimeoutFailure,
  WorkflowFailedError,
  type Client,
} from '@temporalio/client';
import { createApp } from './app';

const day = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const search = { city: 'Delhi', checkIn: day(7), checkOut: day(9) };
const rate = { hotelId: 'B-DEL-1', name: 'The Imperial', price: 17200, supplier: 'Supplier B' };

const suppliers = [{ supplier: 'Supplier A', status: 'failed' }];

const result = mock.fn<() => Promise<unknown>>();
const cancel = mock.fn(async () => {});
const start = mock.fn(async (..._args: unknown[]) => ({ result, cancel }));
const client = {
  withDeadline: (_deadline: number, fn: () => unknown) => fn(),
  workflow: { start },
} as unknown as Client;

let server: Server;
let url: string;

before(async () => {
  mock.method(console, 'error', () => {}); // hide expected failures
  server = createApp(client).listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/search-hotels`;
});

after(() => {
  server.closeAllConnections();
  server.close();
});

beforeEach(() => {
  for (const fn of [result, cancel, start]) fn.mock.resetCalls();
});

async function post(body: unknown, signal?: AbortSignal) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
    signal,
  });
  return { status: res.status, body: await res.json() };
}

test('returns the cheapest hotel', async () => {
  result.mock.mockImplementation(async () => ({ hotel: rate, suppliers }));
  assert.deepEqual(await post({ ...search, city: ' Delhi ' }), {
    status: 200,
    body: { hotel: rate, suppliers },
  });
  const options = start.mock.calls[0].arguments[1] as { args: unknown[] };
  assert.deepEqual(options.args, [search]); // the city was trimmed
});

test('says so when no hotels are found', async () => {
  result.mock.mockImplementation(async () => ({ hotel: null, suppliers }));
  assert.deepEqual(await post(search), {
    status: 200,
    body: { hotel: null, suppliers, message: 'No hotels found' },
  });
});

const failures: [string, number, unknown][] = [
  ['both suppliers failed', 502, ApplicationFailure.nonRetryable('x', 'AllSuppliersFailed')],
  ['no worker picked it up', 504, new TimeoutFailure('x', undefined, 'START_TO_CLOSE')],
  ['someone cancelled it in Temporal', 409, new CancelledFailure('x')],
  ['the workflow failed unexpectedly', 500, ApplicationFailure.nonRetryable('x', 'Other')],
];
for (const [name, status, cause] of failures) {
  test(`answers ${status} when ${name}`, async () => {
    result.mock.mockImplementation(async () => {
      throw new WorkflowFailedError('x', cause as Error, 'NON_RETRYABLE_FAILURE');
    });
    const res = await post(search);
    assert.equal(res.status, status);
    assert.ok(res.body.error);
  });
}

test('answers 503 when Temporal is unreachable', async () => {
  start.mock.mockImplementationOnce(async () => {
    throw new Error('connection refused');
  });
  assert.equal((await post(search)).status, 503);
});

const invalid: [string, unknown, RegExp][] = [
  ['a blank city', { ...search, city: ' ' }, /city/],
  ['a city that is not text', { ...search, city: 5 }, /city/],
  ['a very long city', { ...search, city: 'x'.repeat(101) }, /too long/],
  ['a date that does not exist', { ...search, checkIn: '2030-02-30' }, /check-in/],
  ['a missing check-out', { ...search, checkOut: undefined }, /check-out/],
  ['check-out on the check-in day', { ...search, checkOut: search.checkIn }, /after/],
  ['a check-in in the past', { ...search, checkIn: day(-3) }, /past/],
  ['malformed JSON', '{oops', /Invalid/],
];
for (const [name, body, message] of invalid) {
  test(`rejects ${name} without starting a workflow`, async () => {
    const res = await post(body);
    assert.equal(res.status, 400);
    assert.match(res.body.error, message);
    assert.equal(start.mock.callCount(), 0);
  });
}

test('cancels the workflow when the caller leaves', async () => {
  const waiting = new Promise<void>((resolve) => {
    result.mock.mockImplementation(() => {
      resolve();
      return new Promise(() => {}); // never finishes
    });
  });
  const cancelled = new Promise<void>((resolve) => {
    cancel.mock.mockImplementationOnce(async () => resolve());
  });

  const caller = new AbortController();
  const request = assert.rejects(post(search, caller.signal), { name: 'AbortError' });
  await waiting;
  caller.abort();

  await request;
  await cancelled;
});
