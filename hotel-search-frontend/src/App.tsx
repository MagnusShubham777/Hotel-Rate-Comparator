import { FormEvent, useState } from "react";

type HotelResult = {
  name: string;
  price: number | string;
  supplier: string;
  hotelId?: string;
  currency?: string;
};

type SearchForm = {
  city: string;
  checkIn: string;
  checkOut: string;
};

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3001/api/search-hotels";

function readHotelResult(payload: unknown): HotelResult {
  const data = payload as Record<string, unknown> | null;
  if (
    !data ||
    typeof data.name !== "string" ||
    !(typeof data.price === "number" || typeof data.price === "string") ||
    typeof data.supplier !== "string"
  ) {
    throw new Error("The server returned an unexpected hotel result.");
  }

  return {
    name: data.name,
    price: data.price,
    supplier: data.supplier,
    hotelId: typeof data.hotelId === "string" ? data.hotelId : undefined,
    currency: typeof data.currency === "string" ? data.currency : undefined,
  };
}

export default function App() {
  const [form, setForm] = useState<SearchForm>({ city: "", checkIn: "", checkOut: "" });
  const [result, setResult] = useState<HotelResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const today = new Date().toISOString().slice(0, 10);

  function update(field: keyof SearchForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setResult(null);

    if (form.checkOut <= form.checkIn) {
      setError("Check-out date must be after the check-in date.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(form),
      });

      if (!response.ok) {
        const serverMessage = await response.text();
        throw new Error(serverMessage || `Search failed (HTTP ${response.status}).`);
      }

      setResult(readHotelResult(await response.json()));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to search hotels. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page-shell">
      <section className="search-panel" aria-labelledby="page-title">
        <p className="eyebrow">TRAVEL PLANNER</p>
        <h1 id="page-title">Find a hotel</h1>
        <p className="intro">Enter your destination and dates to see an available stay.</p>

        <form onSubmit={handleSubmit} className="search-form">
          <label>
            City
            <input
              type="text"
              value={form.city}
              onChange={(event) => update("city", event.target.value)}
              placeholder="e.g. Jaipur"
              autoComplete="address-level2"
              required
            />
          </label>

          <div className="date-row">
            <label>
              Check-in date
              <input
                type="date"
                value={form.checkIn}
                min={today}
                onChange={(event) => update("checkIn", event.target.value)}
                required
              />
            </label>
            <label>
              Check-out date
              <input
                type="date"
                value={form.checkOut}
                min={form.checkIn || today}
                onChange={(event) => update("checkOut", event.target.value)}
                required
              />
            </label>
          </div>

          <button type="submit" disabled={loading}>
            {loading ? <><span className="spinner" aria-hidden="true" /> Searching…</> : "Search hotels"}
          </button>
        </form>

        <div className="feedback" aria-live="polite" aria-atomic="true">
          {loading && <p className="loading-copy">Looking for available stays…</p>}
          {error && <p className="error-message" role="alert">{error}</p>}
          {result && (
            <article className="result-card" aria-label="Hotel search result">
              <p className="result-label">YOUR MATCH</p>
              <h2>{result.name}</h2>
              <dl>
                <div><dt>Price</dt><dd>{result.currency ? `${result.currency} ` : ""}{result.price}</dd></div>
                <div><dt>Supplier</dt><dd>{result.supplier}</dd></div>
              </dl>
            </article>
          )}
        </div>
      </section>
    </main>
  );
}
