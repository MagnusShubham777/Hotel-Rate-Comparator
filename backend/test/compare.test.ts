import { describe, expect, it } from "vitest";
import { cheapestRate } from "../src/shared/compare.js";

const hotel = (hotelId: string, price: number) => ({ hotelId, name: hotelId, price });

describe("cheapestRate", () => {
  it("returns the cheaper Supplier A result", () => {
    expect(cheapestRate([
      { supplier: "Supplier A", hotels: [hotel("a", 90)] },
      { supplier: "Supplier B", hotels: [hotel("b", 100)] },
    ])).toMatchObject({ hotelId: "a", supplier: "Supplier A", price: 90 });
  });

  it("returns the cheaper Supplier B result", () => {
    expect(cheapestRate([
      { supplier: "Supplier A", hotels: [hotel("a", 100)] },
      { supplier: "Supplier B", hotels: [hotel("b", 90)] },
    ])).toMatchObject({ hotelId: "b", supplier: "Supplier B", price: 90 });
  });

  it("breaks equal price ties deterministically in favor of Supplier A", () => {
    expect(cheapestRate([
      { supplier: "Supplier B", hotels: [hotel("b", 100)] },
      { supplier: "Supplier A", hotels: [hotel("a", 100)] },
    ])).toMatchObject({ hotelId: "a", supplier: "Supplier A", price: 100 });
  });

  it("ignores empty suppliers and returns null when all are empty", () => {
    expect(cheapestRate([
      { supplier: "Supplier A", hotels: [] },
      { supplier: "Supplier B", hotels: [hotel("b", 90)] },
    ])).toMatchObject({ hotelId: "b", supplier: "Supplier B" });
    expect(cheapestRate([
      { supplier: "Supplier A", hotels: [] },
      { supplier: "Supplier B", hotels: [] },
    ])).toBeNull();
  });
});
