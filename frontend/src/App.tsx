import { useEffect, useRef, useState, type FormEvent } from 'react';
import { searchHotels, type Rate, type SearchInput } from './api';

// The page is always in exactly one of these states.
type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; hotel: Rate; search: SearchInput }
  | { status: 'empty'; search: SearchInput }
  | { status: 'error'; message: string };

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** A YYYY-MM-DD date in the user's own time zone. */
function isoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function dayAfter(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  return isoDate(new Date(year, month - 1, day + 1));
}

/** 2027-02-10 becomes "10 Feb 2027". */
function readableDate(value: string): string {
  return new Date(`${value}T00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function App() {
  const [state, setState] = useState<State>({ status: 'idle' });
  const today = isoDate(new Date());
  const [checkIn, setCheckIn] = useState('');
  const request = useRef<AbortController | null>(null);

  // Stop any search still running if this component goes away.
  useEffect(() => () => request.current?.abort(), []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const search: SearchInput = {
      city: String(form.get('city')).trim(),
      checkIn: String(form.get('checkIn')),
      checkOut: String(form.get('checkOut')),
    };

    const controller = new AbortController();
    request.current = controller;
    setState({ status: 'loading' });
    try {
      const hotel = await searchHotels(search, controller.signal);
      setState(hotel ? { status: 'success', hotel, search } : { status: 'empty', search });
    } catch (err) {
      if (controller.signal.aborted) return;
      setState({ status: 'error', message: (err as Error).message });
    }
  }

  // Dropping the request makes the API cancel the Temporal workflow.
  function handleCancel() {
    request.current?.abort();
    setState({ status: 'idle' });
  }

  const loading = state.status === 'loading';

  return (
    <main>
      <h1>Find the best hotel rate</h1>
      <p className="intro">We check two suppliers and show you the cheaper one.</p>

      <form onSubmit={handleSubmit}>
        <fieldset disabled={loading}>
          <label className="city">
            City
            <input name="city" required maxLength={100} placeholder="Delhi" autoComplete="off" />
          </label>
          <label>
            Check-in
            <input
              name="checkIn"
              type="date"
              required
              min={today}
              value={checkIn}
              onChange={(event) => setCheckIn(event.target.value)}
            />
          </label>
          <label>
            Check-out
            <input name="checkOut" type="date" required min={dayAfter(checkIn || today)} />
          </label>
        </fieldset>
        {loading ? (
          <button key="cancel" type="button" className="secondary" onClick={handleCancel}>
            Cancel search
          </button>
        ) : (
          <button key="search" type="submit">
            Search hotels
          </button>
        )}
      </form>

      <section aria-live="polite">
        {state.status === 'loading' && (
          <p className="loading">
            <span className="spinner" aria-hidden="true" />
            Comparing rates…
          </p>
        )}
        {state.status === 'success' && (
          <article className="result">
            <div>
              <h2>{state.hotel.name}</h2>
              <p>
                {state.search.city}, {readableDate(state.search.checkIn)} to{' '}
                {readableDate(state.search.checkOut)}
              </p>
              <p>Offered by {state.hotel.supplier}</p>
            </div>
            <p className="price">
              {rupees.format(state.hotel.price)}
              <span>per night</span>
            </p>
          </article>
        )}
        {state.status === 'empty' && (
          <p className="empty">
            No hotels found in {state.search.city} for those dates. Try another city or dates.
          </p>
        )}
        {state.status === 'error' && (
          <p className="error" role="alert">
            {state.message}
          </p>
        )}
      </section>
    </main>
  );
}
