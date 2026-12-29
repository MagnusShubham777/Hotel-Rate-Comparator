import type { Hotel, SearchRequest, SupplierResponse } from "../shared/types.js";

const supplierUrls = {
  supplierA: process.env.SUPPLIER_A_URL ?? "http://localhost:3001/supplierA/hotels",
  supplierB: process.env.SUPPLIER_B_URL ?? "http://localhost:3001/supplierB/hotels",
};

async function requestSupplier(
  supplier: "supplierA" | "supplierB",
  search: SearchRequest,
): Promise<Hotel[]> {
  const url = new URL(supplierUrls[supplier]);
  url.searchParams.set("city", search.city);
  url.searchParams.set("checkIn", search.checkIn);
  url.searchParams.set("checkOut", search.checkOut);
  const behavior = search.supplierBehaviors?.[supplier];
  if (behavior) url.searchParams.set("behavior", behavior);

  const response = await fetch(url, { signal: AbortSignal.timeout(4_500) });
  if (!response.ok) throw new Error(`${supplier} returned HTTP ${response.status}`);
  const payload = (await response.json()) as Partial<SupplierResponse>;
  if (!Array.isArray(payload.hotels)) throw new Error(`${supplier} returned an invalid hotel list`);
  return payload.hotels.filter(
    (hotel): hotel is Hotel =>
      typeof hotel?.hotelId === "string" && typeof hotel.name === "string" &&
      typeof hotel.price === "number" && Number.isFinite(hotel.price) && hotel.price >= 0,
  );
}

export function fetchSupplierA(search: SearchRequest): Promise<Hotel[]> {
  return requestSupplier("supplierA", search);
}

export function fetchSupplierB(search: SearchRequest): Promise<Hotel[]> {
  return requestSupplier("supplierB", search);
}
