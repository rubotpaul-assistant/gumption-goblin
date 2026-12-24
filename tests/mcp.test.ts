import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMcpServer, GumptionService, openDatabase } from "../src";

describe("MCP", () => {
  test("introduces itself with an icon Claude can use and titled tools", async () => {
    const service = new GumptionService(openDatabase(":memory:"));
    const server = createMcpServer(service);
    const client = new Client({ name: "acceptance-client", version: "1.0.0" });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);

    const info = client.getServerVersion()!;
    expect(info.title).toBe("Gumption Goblin");
    expect(info.description).toBeTruthy();
    expect(client.getInstructions()).toContain("Gumption Goblin");
    // Claude's limits: one inline PNG, 64 to 128 px, under 10 KB, in a serverInfo
    // under about 16,000 characters.
    const [icon] = info.icons!;
    const png = Buffer.from(
      icon!.src.replace("data:image/png;base64,", ""),
      "base64",
    );
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([128, 128]);
    expect(png.length).toBeLessThan(10_000);
    expect(JSON.stringify(info).length).toBeLessThan(16_000);
    const { tools } = await client.listTools();
    expect(tools.filter((tool) => !tool.title)).toEqual([]);
    await client.close();
  });

  test("discovers and calls every required tool through the SDK transport", async () => {
    const service = new GumptionService(
      openDatabase(":memory:"),
      () => new Date("2026-01-01T12:00:00Z"),
      () => 0,
    );
    const server = createMcpServer(service);
    const client = new Client({ name: "acceptance-client", version: "1.0.0" });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);
    const tools = await client.listTools();
    const names = tools.tools.map((tool) => tool.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "gumption_draw_prompt",
        "gumption_get_current_prompt",
        "gumption_skip_prompt",
        "gumption_rate_before",
        "gumption_complete_attempt",
        "gumption_get_attempt",
        "gumption_update_attempt",
        "gumption_delete_attempt",
        "gumption_list_attempts",
        "gumption_create_prompt",
        "gumption_update_prompt",
        "gumption_archive_prompt",
        "gumption_list_prompts",
        "gumption_get_preferences",
        "gumption_update_preferences",
        "gumption_configure_reminders",
        "gumption_list_reminders",
        "gumption_list_reminder_inbox",
        "gumption_delete_reminder",
        "gumption_get_progress",
        "gumption_export_data",
        "gumption_delete_all_data",
        "gumption_show_dashboard",
        "gumption_show_history",
      ]),
    );
    const call = async (name: string, args: Record<string, unknown> = {}) =>
      (await client.callTool({ name, arguments: args })).structuredContent as {
        ok: boolean;
        data?: Record<string, unknown>;
      };
    expect((await call("gumption_get_preferences")).ok).toBe(true);
    expect(
      (
        await client.callTool({
          name: "gumption_get_attempt",
          arguments: { id: "missing" },
        })
      ).isError,
    ).toBe(true);
    expect(
      (
        await client.callTool({
          name: "gumption_skip_prompt",
          arguments: { draw_id: "missing", reason: "x".repeat(501) },
        })
      ).isError,
    ).toBe(true);
    expect(
      (
        await call("gumption_update_preferences", {
          patch: { min_difficulty: 1 },
        })
      ).ok,
    ).toBe(true);
    const createArgs = {
      idempotency_key: "test-create-prompt",
      prompt: {
        title: "Choose a snack",
        invitation_text:
          "Ask an opted-in adult peer whether you may choose the shared snack.",
        category: "social",
        difficulty: 1,
        modality: "text",
        accessibility_tags: [],
        accessibility_notes: null,
        active: true,
        safety_flags: [],
        exclusion_notes: null,
      },
    };
    const prompt = await call("gumption_create_prompt", createArgs);
    expect(await call("gumption_create_prompt", createArgs)).toMatchObject({
      ...prompt,
      replayed: true,
    });
    const promptId = prompt.data?.id as string;
    await call("gumption_update_prompt", {
      id: promptId,
      patch: { title: "Choose our snack" },
    });
    await call("gumption_list_prompts");
    const drawn = await call("gumption_draw_prompt");
    const drawId = drawn.data?.id as string;
    await call("gumption_get_current_prompt");
    await call("gumption_rate_before", { draw_id: drawId, rating: 2 });
    const completionArgs = {
      idempotency_key: "test-completion",
      draw_id: drawId,
      attempted_at: "2026-01-01T12:15:00Z",
      after_rating: 1,
      outcome: "no",
      note: "Accepted immediately",
    };
    const completed = await call("gumption_complete_attempt", completionArgs);
    expect(
      await call("gumption_complete_attempt", completionArgs),
    ).toMatchObject({ ...completed, replayed: true });
    expect(await call("gumption_list_reminder_inbox")).toMatchObject({
      ok: true,
      data: { items: [] },
    });
    const attemptId = completed.data?.id as string;
    await call("gumption_get_attempt", { id: attemptId });
    await call("gumption_update_attempt", {
      id: attemptId,
      patch: { note: null },
    });
    await call("gumption_list_attempts", { limit: 50 });
    await call("gumption_get_progress", {
      start: "2026-01-01T00:00:00Z",
      end: "2026-01-02T00:00:00Z",
    });
    await call("gumption_delete_attempt", { id: attemptId });
    await call("gumption_archive_prompt", { id: promptId });
    const schedule = await call("gumption_configure_reminders", {
      schedule: {
        days_of_week: [4],
        local_time: "09:00",
        timezone: "UTC",
        enabled: false,
        paused: false,
        quiet_hours_enabled: false,
        quiet_hours_start: null,
        quiet_hours_end: null,
      },
    });
    await call("gumption_list_reminders");
    await call("gumption_delete_reminder", { id: schedule.data?.id as string });
    const next = await call("gumption_draw_prompt");
    await call("gumption_skip_prompt", {
      draw_id: next.data?.id as string,
      draw_next: false,
    });
    expect(
      (await call("gumption_delete_all_data", { confirmation: "wrong" })).ok,
    ).toBe(false);
    await client.close();
    await server.close();
  });
});
