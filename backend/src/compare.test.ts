import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cheapestRate, quoteFrom } from './compare';

const hotel = (price: number) => ({ hotelId: `H${price}`, name: 'Hotel', price });
const best = (a: number[], b: number[]) =>
  cheapestRate([quoteFrom('Supplier A', a.map(hotel)), quoteFrom('Supplier B', b.map(hotel))]);

test("quotes a supplier's cheapest hotel", () => {
  assert.deepEqual(quoteFrom('Supplier A', [hotel(300), hotel(100), hotel(200)]), {
    supplier: 'Supplier A',
    status: 'quoted',
    hotel: hotel(100),
  });
  assert.deepEqual(quoteFrom('Supplier B', []), { supplier: 'Supplier B', status: 'empty' });
});

test('picks the cheapest hotel across both suppliers', () => {
  assert.deepEqual(best([300, 100], [200]), { ...hotel(100), supplier: 'Supplier A' });
  assert.deepEqual(best([300], [400, 200]), { ...hotel(200), supplier: 'Supplier B' });
});

test('Supplier A wins a tie', () => {
  assert.equal(best([100], [100])?.supplier, 'Supplier A');
});

test('uses whichever supplier has hotels', () => {
  assert.equal(best([], [100])?.supplier, 'Supplier B');
  assert.equal(best([100], [])?.supplier, 'Supplier A');
});

test('ignores suppliers that failed or timed out', () => {
  assert.equal(
    cheapestRate([
      { supplier: 'Supplier A', status: 'failed' },
      { supplier: 'Supplier B', status: 'timeout' },
    ]),
    null,
  );
});

test('returns null when neither has hotels', () => {
  assert.equal(best([], []), null);
});
