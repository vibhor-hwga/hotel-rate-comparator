import { useEffect, useRef, useState, type FormEvent } from 'react';
import { searchHotels, type SearchInput, type SearchResult } from './api';
import { Results } from './Results';

// The page is always in exactly one of these states.
type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; result: SearchResult; search: SearchInput }
  | { status: 'error'; message: string };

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
      const result = await searchHotels(search, controller.signal);
      setState({ status: 'done', result, search });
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
        {state.status === 'done' && <Results result={state.result} search={state.search} />}
        {state.status === 'error' && (
          <p className="error" role="alert">
            {state.message}
          </p>
        )}
      </section>
    </main>
  );
}
