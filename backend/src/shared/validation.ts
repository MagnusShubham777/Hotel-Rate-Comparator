import type { SearchRequest, SupplierBehavior } from "./types.js";

const behaviors = new Set<SupplierBehavior>(["normal", "delay", "empty", "error", "fail-twice"]);
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export function isSearchRequest(value: unknown): value is SearchRequest {
  if (!value || typeof value !== "object") return false;
  const request = value as Record<string, unknown>;
  if (
    typeof request.city !== "string" || !request.city.trim() ||
    typeof request.checkIn !== "string" || !datePattern.test(request.checkIn) ||
    typeof request.checkOut !== "string" || !datePattern.test(request.checkOut) ||
    request.checkOut <= request.checkIn
  ) return false;

  if (request.supplierBehaviors !== undefined) {
    if (!request.supplierBehaviors || typeof request.supplierBehaviors !== "object") return false;
    const supplied = request.supplierBehaviors as Record<string, unknown>;
    if (supplied.supplierA !== undefined && !behaviors.has(supplied.supplierA as SupplierBehavior)) return false;
    if (supplied.supplierB !== undefined && !behaviors.has(supplied.supplierB as SupplierBehavior)) return false;
  }
  return true;
}
