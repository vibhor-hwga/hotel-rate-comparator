import type { SearchInput } from './types';

function isRealDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // The round trip rejects dates that do not exist, such as 2027-02-30.
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Returns the cleaned input, or a message the user can act on. */
export function validateSearch(body: unknown): { input: SearchInput } | { error: string } {
  const { city, checkIn, checkOut } = (body ?? {}) as Record<string, unknown>;

  if (typeof city !== 'string' || city.trim() === '') return { error: 'Enter a city.' };
  if (city.trim().length > 100) return { error: 'That city name is too long.' };
  if (!isRealDate(checkIn)) return { error: 'Enter a valid check-in date.' };
  if (!isRealDate(checkOut)) return { error: 'Enter a valid check-out date.' };
  if (checkOut <= checkIn) return { error: 'Check-out must be after check-in.' };

  // The user may be in any time zone, so allow "today" wherever it is latest.
  const earliestToday = new Date(Date.now() - 12 * 3_600_000).toISOString().slice(0, 10);
  if (checkIn < earliestToday) return { error: 'Check-in cannot be in the past.' };

  return { input: { city: city.trim(), checkIn, checkOut } };
}
