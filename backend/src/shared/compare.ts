import type { Hotel, HotelRate, SupplierName } from "./types.js";

export function cheapestRate(
  rates: Array<{ supplier: SupplierName; hotels: Hotel[] }>,
): HotelRate | null {
  const candidates = rates.flatMap(({ supplier, hotels }) =>
    hotels.map((hotel) => ({ ...hotel, supplier })),
  );
  candidates.sort((a, b) => a.price - b.price || a.supplier.localeCompare(b.supplier) || a.hotelId.localeCompare(b.hotelId));
  return candidates[0] ?? null;
}
