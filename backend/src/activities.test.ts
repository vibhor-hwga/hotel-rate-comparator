// The real activities against the real mock suppliers, without a Temporal server.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { afterEach, test } from 'node:test';
import { MockActivityEnvironment } from '@temporalio/testing';
import { DefaultLogger } from '@temporalio/worker';
import { fetchSupplierA, fetchSupplierB } from './activities';
import { createSuppliers } from './suppliers';

const activityEnv = () =>
  new MockActivityEnvironment({}, { logger: new DefaultLogger('ERROR') }); // hide expected warnings

const input = { city: 'Delhi', checkIn: '2030-01-10', checkOut: '2030-01-12' };
let stopSuppliers = () => {};

async function startSuppliers(modes: { A?: string; B?: string }) {
  const server = createSuppliers(modes).listen(0, '127.0.0.1');
  await once(server, 'listening');
  process.env.SUPPLIER_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  stopSuppliers = () => {
    server.closeAllConnections();
    server.close();
  };
  return server;
}

afterEach(() => stopSuppliers());

test('returns the hotels a supplier offers', async () => {
  await startSuppliers({});
  const hotels = await activityEnv().run(fetchSupplierA, input);
  assert.deepEqual(hotels.map((hotel) => hotel.price), [18500, 21000]);
});

test('returns an empty list when a supplier has nothing', async () => {
  await startSuppliers({ A: 'empty' });
  assert.deepEqual(await activityEnv().run(fetchSupplierA, input), []);
});

test('throws on a server error, so that Temporal retries', async () => {
  await startSuppliers({ B: 'error' });
  await assert.rejects(activityEnv().run(fetchSupplierB, input), {
    message: 'Supplier B returned 500',
  });
});

test('heartbeats while waiting, and drops the HTTP request when cancelled', async () => {
  const server = await startSuppliers({ A: 'timeout' });
  const hungUp = new Promise<void>((resolve) => {
    server.on('request', (_req, res) => res.on('close', resolve));
  });

  const env = activityEnv();
  const running = assert.rejects(env.run(fetchSupplierA, input), { name: 'CancelledFailure' });
  await once(env, 'heartbeat');
  env.cancel();

  await running;
  await hungUp;
});
