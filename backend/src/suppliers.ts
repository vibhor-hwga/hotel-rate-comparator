// Two fake external hotel APIs. They know nothing about Temporal.
//
// Set SUPPLIER_A_MODE or SUPPLIER_B_MODE to misbehave on purpose:
//   ok (default)
//   error    always answers HTTP 500
//   empty    answers with no hotels
//   slow     answers after 8 seconds
//   timeout  never answers
//   flaky    fails twice, then succeeds, and repeats
import { setTimeout as sleep } from 'node:timers/promises';
import express, { type Express } from 'express';
import type { Hotel } from './types';

type HotelsByCity = Record<string, Hotel[]>;

const supplierA: HotelsByCity = {
  delhi: [
    { hotelId: 'A1', name: 'Taj Palace', price: 9500 },
    { hotelId: 'A2', name: 'Lemon Tree', price: 4200 },
  ],
  mumbai: [{ hotelId: 'A3', name: 'Sea View', price: 7800 }],
  goa: [{ hotelId: 'A4', name: 'Palm Beach', price: 5000 }],
};

const supplierB: HotelsByCity = {
  delhi: [{ hotelId: 'B1', name: 'Lemon Tree', price: 3900 }], // B is cheaper
  mumbai: [{ hotelId: 'B2', name: 'Sea View', price: 8100 }], // A is cheaper
  goa: [{ hotelId: 'B3', name: 'Palm Beach', price: 5000 }], // a tie
  jaipur: [{ hotelId: 'B4', name: 'Pink City Inn', price: 3100 }], // only B
};

const MODES = ['ok', 'error', 'empty', 'slow', 'timeout', 'flaky'];

function addSupplier(app: Express, name: 'A' | 'B', hotelsByCity: HotelsByCity, mode = 'ok') {
  if (!MODES.includes(mode)) {
    throw new Error(`SUPPLIER_${name}_MODE must be one of: ${MODES.join(', ')}`);
  }
  console.log(`[supplier ${name}] mode: ${mode}`);
  let requests = 0;

  app.get(`/supplier${name}/hotels`, async (req, res) => {
    const city = String(req.query.city ?? '').trim().toLowerCase();
    console.log(`[supplier ${name}] asked for "${city}", ${req.query.checkIn} to ${req.query.checkOut}`);
    requests += 1;
    res.on('close', () => {
      if (!res.writableFinished) console.log(`[supplier ${name}] caller hung up`);
    });

    if (mode === 'timeout') return;
    if (mode === 'slow') await sleep(8000);
    if (res.destroyed) return;
    if (mode === 'error' || (mode === 'flaky' && requests % 3 !== 0)) {
      res.status(500).json({ error: 'Simulated failure' });
      return;
    }
    res.json(mode === 'empty' ? [] : (hotelsByCity[city] ?? []));
  });
}

export function createSuppliers(modes: { A?: string; B?: string } = {}) {
  const app = express();
  addSupplier(app, 'A', supplierA, modes.A);
  addSupplier(app, 'B', supplierB, modes.B);
  return app;
}

// Only listen when started directly, not when a test imports this file.
if (require.main === module) {
  createSuppliers({
    A: process.env.SUPPLIER_A_MODE,
    B: process.env.SUPPLIER_B_MODE,
  }).listen(4000, '127.0.0.1', () => console.log('Suppliers on http://127.0.0.1:4000'));
}
