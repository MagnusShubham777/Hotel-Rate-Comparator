import type { Express, Request, Response } from "express";
import type { SupplierBehavior } from "../shared/types.js";

const failCounts = new Map<string, number>();
const validBehaviors = new Set<SupplierBehavior>(["normal", "delay", "empty", "error", "fail-twice"]);

function supplierRoute(app: Express, supplier: "supplierA" | "supplierB", basePrice: number) {
  app.get(`/${supplier}/hotels`, async (request: Request, response: Response) => {
    const behaviorValue = request.query.behavior;
    const behavior = typeof behaviorValue === "string" && validBehaviors.has(behaviorValue as SupplierBehavior)
      ? behaviorValue as SupplierBehavior
      : (process.env[`${supplier.toUpperCase()}_BEHAVIOR`] as SupplierBehavior | undefined) ?? "normal";

    if (behavior === "delay") {
      const delayMs = Math.min(30_000, Math.max(0, Number(request.query.delayMs) || 6_000));
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
    if (behavior === "error") {
      response.status(503).json({ error: `${supplier} is temporarily unavailable` });
      return;
    }
    if (behavior === "fail-twice") {
      const key = `${supplier}:${String(request.query.city ?? "")}`;
      const attempts = failCounts.get(key) ?? 0;
      failCounts.set(key, attempts + 1);
      if (attempts < 2) {
        response.status(503).json({ error: `${supplier} simulated transient failure ${attempts + 1}` });
        return;
      }
    }
    if (behavior === "empty") {
      response.json({ hotels: [] });
      return;
    }

    const city = typeof request.query.city === "string" ? request.query.city : "your destination";
    response.json({
      hotels: [
        { hotelId: `${supplier}-central`, name: `${city} Central Hotel`, price: basePrice },
        { hotelId: `${supplier}-garden`, name: `${city} Garden Stay`, price: basePrice + 25 },
      ],
    });
  });
}

export function registerMockSuppliers(app: Express) {
  supplierRoute(app, "supplierA", Number(process.env.SUPPLIER_A_PRICE) || 125);
  supplierRoute(app, "supplierB", Number(process.env.SUPPLIER_B_PRICE) || 110);
  app.post("/__reset-suppliers", (_request, response) => {
    failCounts.clear();
    response.status(204).end();
  });
}
