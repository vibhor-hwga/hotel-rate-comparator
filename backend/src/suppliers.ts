// A fake external hotel API. It knows nothing about Temporal.
import express from 'express';
import type { Hotel } from './types';

const hotelsByCity: Record<string, Hotel[]> = {
  delhi: [
    { hotelId: 'A1', name: 'Taj Palace', price: 9500 },
    { hotelId: 'A2', name: 'Lemon Tree', price: 4200 },
  ],
  mumbai: [{ hotelId: 'A3', name: 'Sea View', price: 7800 }],
};

const app = express();

app.get('/supplierA/hotels', (req, res) => {
  const city = String(req.query.city ?? '').toLowerCase();
  console.log(`[supplier A] asked for "${city}"`);
  res.json(hotelsByCity[city] ?? []);
});

app.listen(4000, '127.0.0.1', () => console.log('Suppliers on http://127.0.0.1:4000'));
