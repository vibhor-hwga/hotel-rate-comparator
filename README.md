# Hotel Rate Comparator

Search for a hotel by city and dates. The backend asks two suppliers for rates at the same time and returns the cheapest one, even when a supplier is slow, failing or empty. The page also shows what each supplier offered, or why it had no rate. [Temporal](https://temporal.io) handles the retries, time limits and cancellation.

**Stack:** React, Vite, Node.js, Express and the Temporal SDK, all in TypeScript.

```
React page ──► API ──► Temporal server ◄──► Worker ──► Supplier A
 :5173        :3001        :7233                  └──► Supplier B
                         Web UI :8233                     :4000
```

## Quick start

**In GitHub Codespaces, with nothing to install:** on the repository page, choose **Code → Codespaces → Create codespace on main**. Wait for the setup to finish.

**On your own machine:** install Node.js 22 or later and the [Temporal CLI](https://docs.temporal.io/cli#install), then run this once from the project folder:

```bash
npm run setup
```

Then start everything with one command:

```bash
npm start
```

Open <http://localhost:5173> to search, and <http://localhost:8233> to see each workflow in the Temporal Web UI. In Codespaces, open both from the **Ports** tab. Press `Ctrl+C` to stop everything.

On Windows, Smart App Control can block the Temporal CLI. If it does, use Codespaces or WSL.

## Try it

Search for any of these cities:

| City | Shows | Cheapest rate |
|---|---|---|
| Delhi | Supplier B is cheaper | The Imperial, ₹17,200 |
| Mumbai | Supplier A is cheaper | Trident Nariman Point, ₹14,800 |
| Bengaluru | Supplier B is cheaper | ITC Gardenia, ₹13,200 |
| Chennai | Supplier B is cheaper | ITC Grand Chola, ₹13,500 |
| Hyderabad | Supplier A is cheaper | ITC Kohenur, ₹12,900 |
| Kolkata | Only Supplier A has hotels | The Oberoi Grand, ₹12,800 |
| Goa | Same rate, so Supplier A | Taj Fort Aguada Resort & Spa, ₹19,000 |
| Jaipur | Supplier A is cheaper | The Oberoi Rajvilas, ₹45,000 |
| Udaipur | Supplier B is cheaper | The Oberoi Udaivilas, ₹47,800 |
| Agra | Only Supplier B has hotels | ITC Mughal, ₹11,200 |
| Anywhere else | No hotels found | |

The hotels are real, but the prices are invented for this project and are not actual rates. The project has no connection with the hotels.

### Make a supplier misbehave

Set `SUPPLIER_A_MODE` or `SUPPLIER_B_MODE` when starting the app. With this one, search Delhi and Supplier A's rate is used, because Supplier B takes too long:

```bash
SUPPLIER_B_MODE=slow npm start
```

| Mode | Behaviour |
|---|---|
| `ok` | Answers normally (default) |
| `error` | Always answers HTTP 500 |
| `empty` | Answers with no hotels |
| `slow` | Answers after 8 seconds |
| `timeout` | Never answers |
| `flaky` | Fails twice, then succeeds, and repeats |

### Run each part separately

This lets you restart one part, such as the suppliers, without stopping the rest. Use one terminal for each, from the project folder and in this order:

| # | What | Command |
|---|---|---|
| 1 | Temporal server | `cd backend && npm run temporal` |
| 2 | Mock suppliers | `cd backend && npm run suppliers` |
| 3 | Temporal worker | `cd backend && npm run worker` |
| 4 | API | `cd backend && npm run api` |
| 5 | Web page | `cd frontend && npm run dev` |

## Tests

```bash
npm test
```

The first run downloads a temporary Temporal server. The tests use their own ports, so they can run alongside the app. GitHub Actions runs them on every push. It also builds the page, then starts the whole app and sends it a search.

The scenarios are in [`workflows.test.ts`](backend/src/workflows.test.ts). They run the real workflow on a real Temporal server, with scripted suppliers.

| Scenario | Expected result |
|---|---|
| Supplier A cheaper | A's rate |
| Supplier B cheaper | B's rate |
| Same rate | A's rate |
| One supplier fails | The other's rate |
| Both fail | An error, after three attempts each |
| One is empty | The other's rate |
| Both are empty | "No hotels found" |
| One takes over 5 seconds | It is cancelled, and the other's rate is used |
| Both take over 5 seconds | Both are cancelled, and an error is returned |
| A fails twice, then succeeds | A's rate, on its third attempt |
| User cancels midway | The workflow ends as cancelled, not failed |

The other test files cover the rate comparison, the supplier calls, and every API response. One more test sends a search through the whole backend.

## API

`POST /api/search-hotels`

```bash
curl -X POST http://127.0.0.1:3001/api/search-hotels \
  -H 'Content-Type: application/json' \
  -d '{"city":"Delhi","checkIn":"2030-01-10","checkOut":"2030-01-12"}'
```

```json
{
  "hotel": { "hotelId": "B-DEL-1", "name": "The Imperial", "price": 17200, "supplier": "Supplier B" },
  "suppliers": [
    {
      "supplier": "Supplier A",
      "status": "quoted",
      "hotel": { "hotelId": "A-DEL-1", "name": "The Imperial", "price": 18500 }
    },
    {
      "supplier": "Supplier B",
      "status": "quoted",
      "hotel": { "hotelId": "B-DEL-1", "name": "The Imperial", "price": 17200 }
    }
  ]
}
```

`suppliers` holds each supplier's cheapest hotel. A supplier with no offer has the status `empty`, `failed` or `timeout` instead.

| Status | Meaning |
|---|---|
| 200 | The cheapest hotel, or `"hotel": null` with "No hotels found" |
| 400 | The city or dates are invalid |
| 409 | The search was cancelled from Temporal |
| 500 | Unexpected failure |
| 502 | Both suppliers failed |
| 503 | Temporal is unreachable |
| 504 | The search did not finish within 15 seconds, for example because no worker is running |

Errors look like `{ "error": "Check-out must be after check-in." }`.

## How it works

The logic is in [`workflows.ts`](backend/src/workflows.ts):

- **Parallel calls:** both suppliers are called at once. `Promise.allSettled` keeps one failure from failing the search.
- **Retries:** each supplier gets up to three attempts, about one and then two seconds apart.
- **Time limit:** five seconds in total, retries included. Whatever is still running is then cancelled, and any answer already received is used.
- **Cancellation:** cancelling or leaving the page drops the request. The API then cancels the workflow, which cancels the supplier calls.

| File in `backend/src` | Purpose |
|---|---|
| `workflows.ts` | Orchestrates the search |
| `activities.ts` | Calls the suppliers over HTTP |
| `compare.ts` | Picks the cheapest rate |
| `worker.ts` | Runs the workflow and activities |
| `app.ts`, `server.ts` | The API |
| `validate.ts` | Checks the search input |
| `suppliers.ts` | The two mock supplier APIs |
| `hotels.ts` | The mock hotels and prices |
| `search.ts` | Searches from the terminal: `npm run search -- Delhi` |

## Assumptions

- A search returns the single cheapest hotel, not the best rate for every hotel.
- Prices are per night, in Indian rupees. The brief names neither.
- If one supplier fails and the other has no hotels, the result is "No hotels found", because one supplier did answer. The comparison still shows which supplier failed.
- The comparison shows each supplier's cheapest hotel, so the two may be different hotels.
- The stay total is the nightly price times the number of nights, with no taxes or fees.

## Known limitations

- The mock suppliers use fixed data. They receive the dates, but return the same rates for any dates.
- A city must match by name. Case does not matter, but spelling does: use Bengaluru, not Bangalore.
- When one supplier is failing, the user waits for its retries, up to the five-second limit, even if the other has answered.
- A cancelled supplier call can take up to about two seconds to stop, because it learns of the cancellation from its next heartbeat. The user does not wait for this.
- The Temporal development server keeps its data in memory, so workflow history is lost when it stops.
- The web page has no automated tests. GitHub Actions only checks that it builds and is served.
- This is set up for development only: it has no sign-in, rate limiting or production deployment.
