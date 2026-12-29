import cors from "cors";
import express from "express";
import { randomUUID } from "node:crypto";
import { Connection, Client } from "@temporalio/client";
import { isSearchRequest } from "./shared/validation.js";
import type { SearchRequest } from "./shared/types.js";
import { registerMockSuppliers } from "./suppliers/mockSuppliers.js";

const port = Number(process.env.PORT) || 3001;
const taskQueue = process.env.TEMPORAL_TASK_QUEUE ?? "hotel-rate-comparator";
const temporalAddress = process.env.TEMPORAL_ADDRESS ?? "localhost:7233";

async function main() {
  const connection = await Connection.connect({ address: temporalAddress });
  const temporal = new Client({ connection });
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "16kb" }));

  app.get("/health", (_request, response) => response.json({ status: "ok" }));
  app.post("/api/search-hotels", async (request, response) => {
    if (!isSearchRequest(request.body)) {
      response.status(400).json({ error: "Provide a city and valid check-in and check-out dates. Check-out must be after check-in." });
      return;
    }

    try {
      const workflowId = `hotel-search-${randomUUID()}`;
      const handle = await temporal.workflow.start("compareHotelRates", {
        workflowId,
        taskQueue,
        args: [request.body as SearchRequest],
      });
      const cancelOnDisconnect = () => {
        if (!response.writableEnded) void handle.cancel().catch(() => undefined);
      };
      request.once("aborted", cancelOnDisconnect);
      response.once("close", cancelOnDisconnect);
      const result = await handle.result();
      if ("error" in result) {
        response.status(result.code === "NO_HOTELS" ? 404 : 502).json({ error: result.error });
        return;
      }
      response.json(result);
    } catch (error) {
      const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
      const message = cause instanceof Error ? cause.message : "Hotel search failed.";
      const status = message.toLowerCase().includes("no hotels found") ? 404 : 502;
      response.status(status).json({ error: message });
    }
  });

  registerMockSuppliers(app);
  const server = app.listen(port, () => console.info(`Hotel API and mock suppliers listening on http://localhost:${port}`));
  const shutdown = async () => {
    server.close();
    await connection.close();
  };
  process.once("SIGINT", () => void shutdown());
  process.once("SIGTERM", () => void shutdown());
}

main().catch((error) => {
  console.error("Failed to start hotel API", error);
  process.exitCode = 1;
});
