import { Context } from "@temporalio/activity";
import { Worker } from "@temporalio/worker";
import { TestWorkflowEnvironment } from "@temporalio/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import type { Hotel, SearchRequest } from "../src/shared/types.js";

const taskQueue = `hotel-rate-comparator-tests-${process.pid}-${Date.now()}`;
const workflowsPath = fileURLToPath(new URL("../src/workflows/index.ts", import.meta.url));
const search: SearchRequest = { city: "Jaipur", checkIn: "2026-12-30", checkOut: "2027-01-02" };
const aHotel: Hotel = { hotelId: "a", name: "Hotel A", price: 90 };
const bHotel: Hotel = { hotelId: "b", name: "Hotel B", price: 100 };

let environment: TestWorkflowEnvironment;

beforeAll(async () => {
  environment = await TestWorkflowEnvironment.createFromExistingServer({
    address: process.env.TEMPORAL_TEST_ADDRESS ?? "localhost:7233",
  });
}, 60_000);

afterAll(async () => {
  await environment?.teardown();
});

async function runWorkflow(
  fetchA: (request: SearchRequest) => Promise<Hotel[]>,
  fetchB: (request: SearchRequest) => Promise<Hotel[]>,
) {
  const worker = await Worker.create({
    connection: environment.nativeConnection,
    taskQueue,
    workflowsPath,
    activities: { fetchSupplierA: fetchA, fetchSupplierB: fetchB },
  });
  return worker.runUntil(() => environment.client.workflow.execute("compareHotelRates", {
    workflowId: `scenario-${Date.now()}-${Math.random()}`,
    taskQueue,
    args: [search],
  }));
}

describe("compareHotelRates workflow", () => {
  it("returns Supplier A when A is cheaper", async () => {
    await expect(runWorkflow(async () => [aHotel], async () => [bHotel]))
      .resolves.toMatchObject({ supplier: "Supplier A", price: 90 });
  });

  it("returns Supplier B when B is cheaper", async () => {
    await expect(runWorkflow(async () => [bHotel], async () => [aHotel]))
      .resolves.toMatchObject({ supplier: "Supplier B", price: 90 });
  });

  it("picks Supplier A for the same rate", async () => {
    await expect(runWorkflow(async () => [aHotel], async () => [{ ...bHotel, price: 90 }]))
      .resolves.toMatchObject({ supplier: "Supplier A" });
  });

  it("uses Supplier B when Supplier A fails", async () => {
    await expect(runWorkflow(async () => { throw new Error("A down"); }, async () => [bHotel]))
      .resolves.toMatchObject({ supplier: "Supplier B" });
  });

  it("fails when both suppliers fail", async () => {
    await expect(runWorkflow(async () => { throw new Error("A down"); }, async () => { throw new Error("B down"); }))
      .resolves.toMatchObject({ code: "SUPPLIERS_FAILED", error: "Both hotel suppliers failed." });
  });

  it("uses the available supplier when the other is empty", async () => {
    await expect(runWorkflow(async () => [], async () => [bHotel]))
      .resolves.toMatchObject({ supplier: "Supplier B" });
  });

  it("returns No hotels found when both suppliers are empty", async () => {
    await expect(runWorkflow(async () => [], async () => []))
      .resolves.toMatchObject({ code: "NO_HOTELS", error: "No hotels found." });
  });

  it("retries Supplier A twice and succeeds on its third attempt", async () => {
    let attempts = 0;
    await expect(runWorkflow(async () => {
      attempts += 1;
      if (attempts < 3) throw new Error("transient supplier error");
      return [aHotel];
    }, async () => [{ ...bHotel, price: 120 }]))
      .resolves.toMatchObject({ supplier: "Supplier A" });
    expect(attempts).toBe(3);
  });

  it("cancels a slow supplier at five seconds and returns the completed result", async () => {
    let cancellationObserved = false;
    const slowSupplier = async (): Promise<Hotel[]> => new Promise((resolve, reject) => {
      const timer = setTimeout(() => resolve([bHotel]), 15_000);
      Context.current().cancellationSignal.addEventListener("abort", () => {
        cancellationObserved = true;
        clearTimeout(timer);
        reject(new Error("supplier activity cancelled"));
      }, { once: true });
    });
    await expect(runWorkflow(async () => [aHotel], slowSupplier))
      .resolves.toMatchObject({ supplier: "Supplier A" });
    expect(cancellationObserved).toBe(true);
  }, 20_000);

  it("stops gracefully when the caller cancels the workflow", async () => {
    let markStarted!: () => void;
    const activityStarted = new Promise<void>((resolve) => { markStarted = resolve; });
    let cancellationObserved = false;
    const waitingSupplier = async (): Promise<Hotel[]> => new Promise((_resolve, reject) => {
      markStarted();
      Context.current().cancellationSignal.addEventListener("abort", () => {
        cancellationObserved = true;
        reject(new Error("activity cancelled with workflow"));
      }, { once: true });
    });

    await environment.client.workflow.start("compareHotelRates", {
      workflowId: `cancel-test-${Date.now()}`,
      taskQueue,
      args: [search],
    }).then(async (handle) => {
      const worker = await Worker.create({
        connection: environment.nativeConnection,
        taskQueue,
        workflowsPath,
        activities: { fetchSupplierA: waitingSupplier, fetchSupplierB: waitingSupplier },
      });
      void markStarted;
      await worker.runUntil(async () => {
        await activityStarted;
        await handle.cancel();
        await expect(handle.result()).rejects.toThrow();
      });
    });
    expect(cancellationObserved).toBe(true);
  }, 20_000);
});
