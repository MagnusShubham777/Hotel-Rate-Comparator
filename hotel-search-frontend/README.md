# Hotel search frontend

Small React + TypeScript frontend for searching a hotel by city and dates.

## Run

```sh
npm install
npm run dev
```

Set `VITE_API_URL` in a `.env` file to point at the backend search route. The default is `http://localhost:3001/api/search-hotels`.

The app sends a JSON `POST` request with this body:

```json
{
  "city": "Jaipur",
  "checkIn": "2026-12-30",
  "checkOut": "2027-01-02"
}
```

The backend should return one JSON object:

```json
{
  "hotelId": "hotel-101",
  "name": "Example Hotel",
  "price": 125,
  "currency": "USD",
  "supplier": "Example Supplier"
}
```

`currency` is optional. Non-2xx responses are displayed as errors; a plain-text response body is used as the error message when provided.
