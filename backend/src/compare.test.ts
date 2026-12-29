import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cheapestRate } from './compare';

const hotel = (price: number) => ({ hotelId: `H${price}`, name: 'Hotel', price });

test('picks the cheapest hotel across both suppliers', () => {
  assert.deepEqual(cheapestRate([hotel(300), hotel(100)], [hotel(200)]), {
    ...hotel(100),
    supplier: 'Supplier A',
  });
  assert.equal(cheapestRate([hotel(300)], [hotel(400), hotel(200)])?.supplier, 'Supplier B');
});

test('Supplier A wins a tie', () => {
  assert.equal(cheapestRate([hotel(100)], [hotel(100)])?.supplier, 'Supplier A');
});

test('uses whichever supplier has hotels', () => {
  assert.equal(cheapestRate([], [hotel(100)])?.supplier, 'Supplier B');
  assert.equal(cheapestRate([hotel(100)], [])?.supplier, 'Supplier A');
});

test('returns null when neither has hotels', () => {
  assert.equal(cheapestRate([], []), null);
});
