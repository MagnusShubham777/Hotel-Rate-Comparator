# Hotel Rate Comparator using Temporal Workflows

A TypeScript full stack sample that searches two hotel suppliers in parallel, compares their rates in a Temporal workflow, and returns the lowest available rate. It contains a React frontend, an Express API, a Temporal worker, and local mock supplier endpoints.

## Prerequisites

- Node.js 20 or newer
- npm
- Docker with Compose (for the local Temporal development server)

## Start the app

Start Temporal from the repository root:

```sh
docker compose up -d
```

In separate terminals, start the API and worker:

```sh
cd backend
npm install
npm run dev:api
```

```sh
cd backend
npm run dev:worker
```

Then start the frontend:

```sh
cd hotel-search-frontend
npm install
npm run dev
```

Open the Vite URL printed in the frontend terminal. The backend listens on `http://localhost:3001`; the Temporal UI is available at `http://localhost:8233`.

## API

`POST /api/search-hotels` accepts:

```json
{
  "city": "Jaipur",
  "checkIn": "2026-12-30",
  "checkOut": "2027-01-02"
}
```

It returns the cheapest hotel as `{ "hotelId", "name", "price", "supplier" }`. When prices tie, Supplier A wins. Invalid requests return HTTP 400, both supplier failures return HTTP 502, and successful supplier responses with no hotels return HTTP 404.

The mock supplier endpoints are `GET /supplierA/hotels` and `GET /supplierB/hotels`. They accept `city`, `checkIn`, and `checkOut` query parameters and return `{ "hotels": [{ "hotelId", "name", "price" }] }`. Mock behavior can be selected with `behavior=normal|delay|empty|error|fail-twice`. Delays default to 6 seconds and can be set with `delayMs` up to 30 seconds. The search API also accepts optional `supplierBehaviors.supplierA` and `supplierBehaviors.supplierB` values for exercising mock scenarios.

## Tests and build

```sh
cd backend
npm test
npm run build
```

```sh
cd hotel-search-frontend
npm run build
```

Workflow tests connect to the local Temporal server at `localhost:7233` (override with `TEMPORAL_TEST_ADDRESS`). Start it with `docker compose up -d` before running `npm test`. Tests cover the lower-price and deterministic-tie cases, one or both suppliers failing, empty responses, supplier retries, cancellation after the five-second deadline, and caller cancellation.

## Configuration

Backend environment variables:

- `PORT` (default `3001`)
- `TEMPORAL_ADDRESS` (default `localhost:7233`)
- `TEMPORAL_TASK_QUEUE` (default `hotel-rate-comparator`)
- `SUPPLIER_A_URL`, `SUPPLIER_B_URL` (mock endpoint URLs by default)
- `SUPPLIER_A_PRICE`, `SUPPLIER_B_PRICE` (mock base prices; defaults `125`, `110`)

Frontend `VITE_API_URL` defaults to `http://localhost:3001/api/search-hotels`.

## Assumptions and limitations

- The sample returns the single lowest priced hotel across both suppliers, not a merged hotel inventory.
- Mock supplier prices are fixed unless configured with environment variables. The `fail-twice` mock tracks failed attempts in memory per city and resets when the API process restarts; `POST /__reset-suppliers` clears those counters.
- Each supplier activity has a five-second schedule deadline and retries up to three times with a short fixed backoff. At the workflow's five-second comparison deadline, unfinished supplier activities are cancelled and completed rates are compared.
- The mock APIs are for local development and do not represent real supplier integrations.

## Repository access

The requested GitHub access grant to `kaushal@tripare.com` requires a GitHub repository and account access. This workspace change does not create or publish a remote repository.
