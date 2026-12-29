import { NativeConnection, Worker } from "@temporalio/worker";
import { fileURLToPath } from "node:url";
import * as activities from "./activities/suppliers.js";

const address = process.env.TEMPORAL_ADDRESS ?? "localhost:7233";
const taskQueue = process.env.TEMPORAL_TASK_QUEUE ?? "hotel-rate-comparator";

async function main() {
  const connection = await NativeConnection.connect({ address });
  const workflowExtension = import.meta.url.endsWith(".ts") ? "ts" : "js";
  const worker = await Worker.create({
    connection,
    taskQueue,
    workflowsPath: fileURLToPath(new URL(`./workflows/index.${workflowExtension}`, import.meta.url)),
    activities,
  });
  console.info(`Temporal worker polling task queue: ${taskQueue}`);
  await worker.run();
}

main().catch((error) => {
  console.error("Temporal worker failed", error);
  process.exitCode = 1;
});
