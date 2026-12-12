import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import {
  createMcpServer,
  dataPath,
  GumptionService,
  openDatabase,
} from "../src";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

test("hosted mode requires an absolute account directory", () => {
  const previous = process.env.WORKSHOP_DATA_DIR;
  process.argv.push("--workshop-mcp");
  try {
    delete process.env.WORKSHOP_DATA_DIR;
    expect(dataPath).toThrow(/absolute/);
    process.env.WORKSHOP_DATA_DIR = "/data/assigned-account";
    expect(dataPath()).toBe("/data/assigned-account/gumption.sqlite");
    process.env.WORKSHOP_DATA_DIR = "relative";
    expect(dataPath).toThrow(/absolute/);
  } finally {
    process.argv.pop();
    if (previous !== undefined) process.env.WORKSHOP_DATA_DIR = previous;
    else delete process.env.WORKSHOP_DATA_DIR;
  }
});

test("hosted stdio persists each tester's data and returns an inline export", async () => {
  const root = mkdtempSync(join(tmpdir(), "gumption-workshop-"));
  const connect = async (account: string) => {
    const client = new Client({ name: "workshop-test", version: "1" });
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [
          "--require",
          require.resolve("tsx/cjs"),
          resolve("src/index.ts"),
          "--workshop-mcp",
        ],
        env: { WORKSHOP_DATA_DIR: join(root, account) },
      }),
    );
    return client;
  };
  const sessions: Client[] = [];
  try {
    const alice = await connect("first");
    sessions.push(alice);
    const draw = await alice.callTool({
      name: "gumption_draw_prompt",
      arguments: {},
    });
    expect(draw.structuredContent).toMatchObject({
      ok: true,
      data: { status: "active" },
    });
    await alice.close();
    const again = await connect("first");
    sessions.push(again);
    const current = await again.callTool({
      name: "gumption_get_current_prompt",
    });
    expect(current.structuredContent?.data).toMatchObject({
      id: (draw.structuredContent?.data as { id: string }).id,
      status: "active",
    });
    const bob = await connect("second");
    sessions.push(bob);
    expect(
      (await bob.callTool({ name: "gumption_get_current_prompt" }))
        .structuredContent,
    ).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    const schema = (await bob.listTools()).tools.find(
      (t) => t.name === "gumption_export_data",
    )?.inputSchema;
    expect(schema?.properties).not.toHaveProperty("directory");
    const exported = await bob.callTool({
      name: "gumption_export_data",
      arguments: {},
    });
    expect(exported.structuredContent).toMatchObject({
      ok: true,
      data: { draws: [], schema_version: 1 },
    });
  } finally {
    await Promise.all(sessions.map((client) => client.close()));
    rmSync(root, { recursive: true, force: true });
  }
}, 20_000);

test("hosted export returns data without a filesystem destination", async () => {
  const db = openDatabase(":memory:");
  const server = createMcpServer(new GumptionService(db), true);
  const client = new Client({ name: "export-test", version: "1" });
  const [local, remote] = InMemoryTransport.createLinkedPair();
  try {
    await Promise.all([server.connect(remote), client.connect(local)]);
    const result = await client.callTool({
      name: "gumption_export_data",
      arguments: {},
    });
    expect(result.structuredContent).toMatchObject({
      ok: true,
      data: { schema_version: 1 },
    });
  } finally {
    await client.close();
    await server.close();
    db.close();
  }
});
