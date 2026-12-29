import { CancellationScope, isCancellation, sleep } from "@temporalio/workflow";
import { proxyActivities } from "@temporalio/workflow";
import type * as supplierActivities from "../activities/suppliers.js";
import { cheapestRate } from "../shared/compare.js";
import type { Hotel, HotelRate, SearchRequest } from "../shared/types.js";

const activities = proxyActivities<typeof supplierActivities>({
  startToCloseTimeout: "5 seconds",
  scheduleToCloseTimeout: "5 seconds",
  retry: {
    initialInterval: "100 milliseconds",
    backoffCoefficient: 1,
    maximumInterval: "100 milliseconds",
    maximumAttempts: 3,
  },
});

type Outcome = { supplier: "Supplier A" | "Supplier B"; hotels: Hotel[] };
type Settled = { status: "fulfilled"; value: Outcome } | { status: "rejected"; reason: unknown };
export type SearchFailure = { error: string; code: "SUPPLIERS_FAILED" | "NO_HOTELS" };

export async function compareHotelRates(search: SearchRequest): Promise<HotelRate | SearchFailure> {
  const rootScope = CancellationScope.current();
  const scopeA = new CancellationScope();
  const scopeB = new CancellationScope();
  let settledA = false;
  let settledB = false;
  const taskA = scopeA.run(async () => ({ supplier: "Supplier A" as const, hotels: await activities.fetchSupplierA(search) })).finally(() => { settledA = true; });
  const taskB = scopeB.run(async () => ({ supplier: "Supplier B" as const, hotels: await activities.fetchSupplierB(search) })).finally(() => { settledB = true; });
  const settledPromise: Promise<[Settled, Settled]> = Promise.allSettled([taskA, taskB]) as Promise<[Settled, Settled]>;
  let completed: { kind: "done"; outcomes: [Settled, Settled] } | { kind: "deadline" };
  try {
    completed = await Promise.race([
      settledPromise.then((outcomes) => ({ kind: "done" as const, outcomes })),
      sleep(5_000).then(() => ({ kind: "deadline" as const })),
    ]);
  } catch (error) {
    if (isCancellation(error)) throw error;
    throw error;
  }

  let outcomes: [Settled, Settled];
  if (completed.kind === "done") {
    outcomes = completed.outcomes;
  } else {
    // At the deadline preserve any completed result and cancel only the activity still running.
    if (!settledA) scopeA.cancel();
    if (!settledB) scopeB.cancel();
    outcomes = await settledPromise;
  }

  if (rootScope.consideredCancelled) await rootScope.cancelRequested;

  const successful = outcomes.flatMap((outcome) => outcome.status === "fulfilled" ? [outcome.value] : []);
  const result = cheapestRate(successful);
  if (!result) {
    const errors = outcomes.filter((outcome) => outcome.status === "rejected");
    if (errors.length) return { code: "SUPPLIERS_FAILED", error: "Both hotel suppliers failed." };
    return { code: "NO_HOTELS", error: "No hotels found." };
  }
  return result;
}
