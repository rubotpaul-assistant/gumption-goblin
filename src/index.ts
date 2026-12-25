import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { openDatabase } from "./database";
import { createHttpServer } from "./http";
import { runMcp } from "./mcp";
import { GumptionService } from "./service";

export * from "./dashboard";
export * from "./database";
export * from "./domain";
export * from "./history";
export * from "./http";
export * from "./mcp";
export * from "./service";
export * from "./starter-asks";

export function dataPath(): string {
  if (process.argv.includes("--workshop-mcp")) {
    const directory = process.env.WORKSHOP_DATA_DIR;
    if (!directory || !isAbsolute(directory)) {
      throw new Error("An absolute Workshop data directory is required");
    }
    return join(directory, "gumption.sqlite");
  }
  return join(
    process.env.GUMPTION_DATA_DIR ??
      join(homedir(), ".local", "share", "gumption-goblin"),
    "gumption.sqlite",
  );
}
export function startReminderWorker(
  service: GumptionService,
  intervalMs = 60_000,
): () => void {
  service.runReminderWorker();
  const interval = setInterval(() => service.runReminderWorker(), intervalMs);
  interval.unref();
  return () => clearInterval(interval);
}
export async function main(): Promise<
  import("fastify").FastifyInstance | void
> {
  const service = new GumptionService(openDatabase(dataPath()));
  if (process.argv.includes("--workshop-mcp")) {
    service.runReminderWorker();
    return runMcp(service, undefined, true);
  }
  const stopReminderWorker = startReminderWorker(service);
  if (process.argv.includes("--mcp"))
    return runMcp(service, stopReminderWorker);
  const app = createHttpServer(service);
  app.addHook("onClose", async () => stopReminderWorker());
  try {
    await app.listen({
      host: "127.0.0.1",
      port: Number(process.env.PORT ?? 3210),
    });
  } catch (error) {
    stopReminderWorker();
    throw error;
  }
  return app;
}
if (require.main === module) void main();
