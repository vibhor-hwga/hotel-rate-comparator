import type { Rate, SearchInput, SearchResult, SupplierQuote } from './api';

const NO_OFFER = {
  empty: 'No hotels for this search',
  failed: 'Could not be reached',
  timeout: 'Took too long to answer',
};

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** 2027-02-10 becomes "10 Feb 2027". */
function readableDate(value: string): string {
  return new Date(`${value}T00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** Date-only strings are read as UTC, so clock changes cannot skew this. */
function nightsBetween({ checkIn, checkOut }: SearchInput): number {
  return (Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000;
}

/** How the winner compares with the other supplier's best offer, if it made one. */
function savings(winner: Rate, suppliers: SupplierQuote[]): string | null {
  const other = suppliers.find((quote) => quote.supplier !== winner.supplier);
  if (other?.status !== 'quoted') return null;
  const difference = other.hotel.price - winner.price;
  return difference === 0
    ? `Same price as ${other.supplier}`
    : `${rupees.format(difference)} a night less than ${other.supplier}`;
}

export function Results({ result, search }: { result: SearchResult; search: SearchInput }) {
  return (
    <>
      {result.hotel ? (
        <BestRate hotel={result.hotel} suppliers={result.suppliers} search={search} />
      ) : (
        <p>No hotels found in {search.city} for those dates. Try another city or dates.</p>
      )}
      <Comparison result={result} />
    </>
  );
}

interface BestRateProps {
  hotel: Rate;
  suppliers: SupplierQuote[];
  search: SearchInput;
}

function BestRate({ hotel, suppliers, search }: BestRateProps) {
  const nights = nightsBetween(search);
  const saving = savings(hotel, suppliers);
  return (
    <article className="result">
      <div>
        <h2>{hotel.name}</h2>
        <p>
          {search.city}, {readableDate(search.checkIn)} to {readableDate(search.checkOut)}
        </p>
        <p>Offered by {hotel.supplier}</p>
        {saving && <p>{saving}</p>}
      </div>
      <p className="price">
        {rupees.format(hotel.price)}
        <span>per night</span>
        <span>
          {rupees.format(hotel.price * nights)} for {nights} {nights === 1 ? 'night' : 'nights'}
        </span>
      </p>
    </article>
  );
}

function Comparison({ result }: { result: SearchResult }) {
  return (
    <div className="comparison">
      <h3>How we compared</h3>
      <ul>
        {result.suppliers.map((quote) => (
          <li key={quote.supplier}>
            <div>
              <strong>{quote.supplier}</strong>
              <span className="detail">
                {quote.status === 'quoted' ? quote.hotel.name : NO_OFFER[quote.status]}
              </span>
            </div>
            {quote.status === 'quoted' && (
              <div className="amount">
                {rupees.format(quote.hotel.price)}
                {quote.supplier === result.hotel?.supplier && (
                  <span className="best">Best rate</span>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
