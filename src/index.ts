import { homedir } from "node:os";
import { join } from "node:path";
import { openDatabase } from "./database";
import { createHttpServer } from "./http";
import { runMcp } from "./mcp";
import { GumptionService } from "./service";

export * from "./database";
export * from "./domain";
export * from "./http";
export * from "./mcp";
export * from "./service";

export function dataPath(): string {
  return join(
    process.env.GUMPTION_DATA_DIR ??
      join(homedir(), ".local", "share", "gumption-goblin"),
    "gumption.sqlite",
  );
}
export async function main(): Promise<
  import("fastify").FastifyInstance | void
> {
  const service = new GumptionService(openDatabase(dataPath()));
  if (process.argv.includes("--mcp")) return runMcp(service);
  const app = createHttpServer(service);
  await app.listen({
    host: "127.0.0.1",
    port: Number(process.env.PORT ?? 3210),
  });
  return app;
}
if (require.main === module) void main();
