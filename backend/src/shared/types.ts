export type SupplierName = "Supplier A" | "Supplier B";

export type SupplierBehavior = "normal" | "delay" | "empty" | "error" | "fail-twice";

export type Hotel = {
  hotelId: string;
  name: string;
  price: number;
};

export type SearchRequest = {
  city: string;
  checkIn: string;
  checkOut: string;
  supplierBehaviors?: {
    supplierA?: SupplierBehavior;
    supplierB?: SupplierBehavior;
  };
};

export type HotelRate = Hotel & {
  supplier: SupplierName;
};

export type SupplierResponse = {
  hotels: Hotel[];
};
