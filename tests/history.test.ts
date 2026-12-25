import { readFileSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import {
  createMcpServer,
  GumptionService,
  openDatabase,
  type Attempt,
  type History,
} from "../src";
import type { Outcome } from "../src/domain";

const DAY = 86_400_000;
const now = new Date("2026-03-10T12:00:00Z");
const before = (ms: number) => new Date(now.getTime() - ms).toISOString();

interface Try {
  at: string;
  title?: string;
  level?: number;
  nerves?: [number | null, number | null];
  outcome?: Outcome;
}

const connect = async () => {
  const db = openDatabase(":memory:");
  const service = new GumptionService(
    db,
    () => now,
    () => 0,
  );
  const starters = service.listPrompts();
  if (!starters.ok) throw new Error("list failed");
  for (const { id } of starters.data.items) service.archivePrompt(id);
  const server = createMcpServer(service, true);
  const client = new Client({ name: "history-test", version: "1" });
  const [local, remote] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(remote), client.connect(local)]);

  /** Record one try, with every field a person can fill in filled in. */
  const tryAsk = ({
    at,
    title = "Half a stamp",
    level = 1,
    nerves = [null, 0],
    outcome = "no",
  }: Try): Attempt => {
    const prompt = service.createPrompt({
      title,
      invitation_text: "PRIVATE invitation",
      category: "PRIVATE category",
      difficulty: level,
      modality: "text",
      accessibility_tags: ["PRIVATE access tag"],
      accessibility_notes: "PRIVATE access note",
      active: true,
      safety_flags: ["PRIVATE flag"],
      exclusion_notes: "PRIVATE exclusion",
    });
    if (!prompt.ok) throw new Error("prompt failed");
    const draw = service.drawPrompt();
    if (!draw.ok) throw new Error("draw failed");
    if (nerves[0] !== null) service.rateBefore(draw.data.id, nerves[0]);
    const saved = service.completeAttempt(draw.data.id, {
      attempted_at: at,
      after_rating: nerves[1],
      outcome,
      note: "PRIVATE note",
    });
    if (!saved.ok) throw new Error("attempt failed");
    service.archivePrompt(prompt.data.id);
    return saved.data;
  };
  const call = () =>
    client.callTool({ name: "gumption_show_history", arguments: {} });
  return {
    db,
    service,
    client,
    tryAsk,
    call,
    show: async () => (await call()).structuredContent as History,
    close: async () => {
      await client.close();
      await server.close();
      db.close();
    },
  };
};
const none = { count: 0, rated: 0, before: null, after: null };

describe("gumption_show_history", () => {
  test("is a read tool that only the page is offered", async () => {
    const { client, close } = await connect();
    const { tools } = await client.listTools();
    const tool = tools.find(({ name }) => name === "gumption_show_history")!;
    expect(tool).toMatchObject({
      title: "Show the history",
      annotations: { readOnlyHint: true, destructiveHint: false },
    });
    expect(tool._meta).toEqual({ ui: { visibility: ["app"] } });
    expect(tool.inputSchema.properties ?? {}).toEqual({});
    expect(client.getInstructions()).not.toContain("gumption_show_history");
    await close();
  });

  test("can be called with a read-only grant, like every read tool", async () => {
    const { client, close } = await connect();
    const dockerfile = readFileSync("Dockerfile", "utf8");
    const allowed = /WORKSHOP_READ_TOOLS=(\S+)/.exec(dockerfile)![1]!;
    const { tools } = await client.listTools();
    expect(allowed.split(",").sort()).toEqual(
      tools
        .filter((tool) => tool.annotations?.readOnlyHint)
        .map(({ name }) => name)
        .sort(),
    );
    expect(allowed.split(",")).toContain("gumption_show_history");
    await close();
  });

  test("is calm and complete when nothing has been tried", async () => {
    const { call, close } = await connect();
    const result = await call();
    expect(result.isError).toBeFalsy();
    expect(result.content).toEqual([
      { type: "text", text: "History for the dashboard page." },
    ]);
    expect(result.structuredContent).toEqual({
      version: 1,
      goblin: "gumption",
      kind: "asks",
      levels: [
        { name: "easy", ...none },
        { name: "medium", ...none },
        { name: "hard", ...none },
      ],
      asks: [],
      total: 0,
    });
    await close();
  });

  test("averages nerves for each level and lists the asks newest first", async () => {
    const { tryAsk, show, close } = await connect();
    // Saved out of order, with quiet days between them.
    tryAsk({ at: before(9 * DAY), title: "One grape", nerves: [1, 0] });
    tryAsk({ at: before(DAY), title: "Three words", level: 2, nerves: [2, 1] });
    tryAsk({ at: before(3 * DAY), title: "A spare key", nerves: [2, 0] });
    tryAsk({
      at: before(4 * DAY),
      title: "A quiet podcast",
      level: 3,
      nerves: [null, 1],
    });
    tryAsk({
      at: before(2 * DAY),
      title: "A pilot's hat",
      level: 5,
      nerves: [4, 2],
    });
    tryAsk({ at: before(5 * DAY), title: "A tuba", level: 4, nerves: [3, 1] });
    expect(await show()).toEqual({
      version: 1,
      goblin: "gumption",
      kind: "asks",
      levels: [
        // 5 / 3 and 1 / 3, to one decimal.
        { name: "easy", count: 3, rated: 3, before: 1.7, after: 0.3 },
        { name: "medium", count: 1, rated: 0, before: null, after: null },
        { name: "hard", count: 2, rated: 2, before: 3.5, after: 1.5 },
      ],
      asks: [
        ["Three words", 1, 2, 2, 1],
        ["A pilot's hat", 2, 5, 4, 2],
        ["A spare key", 3, 1, 2, 0],
        ["A quiet podcast", 4, 3, null, 1],
        ["A tuba", 5, 4, 3, 1],
        ["One grape", 9, 1, 1, 0],
      ].map(([title, days, level, first, last]) => ({
        title,
        at: before(Number(days) * DAY),
        level,
        before: first,
        after: last,
      })),
      total: 6,
    });
    await close();
  });

  test("agrees with the attempts and progress tools", async () => {
    const { service, tryAsk, show, close } = await connect();
    const outcomes: Outcome[] = ["yes", "no", "partial", "no_response"];
    outcomes.forEach((outcome, day) =>
      tryAsk({
        at: before(day * DAY),
        level: day + 1,
        nerves: [day % 2 ? null : 3, 1],
        outcome,
      }),
    );
    tryAsk({ at: before(DAY), outcome: "not_attempted", nerves: [4, null] });
    const history = await show();
    const listed = service.listAttempts();
    const progress = service.getProgress(
      before(365 * DAY),
      new Date(now.getTime() + 1).toISOString(),
    );
    if (!listed.ok || !progress.ok) throw new Error("read failed");
    const tried = listed.data.items.filter(
      ({ outcome }) => outcome !== "not_attempted",
    );
    expect(history.asks).toEqual(
      tried.map((attempt) => ({
        title: attempt.prompt_snapshot.title,
        at: attempt.attempted_at,
        level: attempt.prompt_snapshot.difficulty,
        before: attempt.before_rating,
        after: attempt.after_rating,
      })),
    );
    const sum = (field: "count" | "rated") =>
      history.levels.reduce((total, level) => total + level[field], 0);
    expect(progress.data).toMatchObject({
      attempted: history.total,
      paired_rating_change: { sample_size: sum("rated") },
    });
    expect(sum("count")).toBe(history.total);
    // The same tallies as the dashboard's bubbles.
    const dashboard = service.getDashboard();
    if (!dashboard.ok) throw new Error("dashboard failed");
    expect(dashboard.data.bubbles.map(({ value }) => Number(value))).toEqual(
      history.levels.map(({ count }) => count),
    );
    await close();
  });

  test("covers exactly the 365 days up to now", async () => {
    const { tryAsk, show, close } = await connect();
    tryAsk({ at: before(-1), title: "A moment from now" });
    tryAsk({ at: before(0), title: "Now" });
    // The same moment, written with another offset.
    tryAsk({ at: "2025-03-10T05:00:00-07:00", title: "A year ago" });
    tryAsk({ at: before(365 * DAY + 1), title: "Just before that" });
    const { asks, levels, total } = await show();
    expect(asks.map(({ title, at }) => [title, at])).toEqual([
      ["Now", "2026-03-10T12:00:00.000Z"],
      ["A year ago", "2025-03-10T12:00:00.000Z"],
    ]);
    expect([total, levels[0]!.count]).toEqual([2, 2]);
    await close();
  });

  test("lists the newest 200 and still counts the rest", async () => {
    const { tryAsk, show, close } = await connect();
    const title = `<b>${"x".repeat(113)}</b>`;
    for (let index = 0; index < 201; index += 1)
      tryAsk({
        at: before(index * 60_000),
        title,
        nerves: [index === 200 ? 4 : 1, 0],
      });
    const { asks, levels, total } = await show();
    expect(asks).toHaveLength(200);
    expect(asks[0]).toMatchObject({ title, at: before(0) });
    expect(asks[199]!.at).toBe(before(199 * 60_000));
    expect(total).toBe(201);
    expect(levels[0]).toMatchObject({ count: 201, rated: 201, before: 1 });
    await close();
  });

  test("keeps the title and level an ask had when it was tried", async () => {
    const { service, tryAsk, show, close } = await connect();
    const saved = tryAsk({ at: before(DAY), title: "One grape", level: 2 });
    const edited = service.updatePrompt(saved.prompt_snapshot.id, {
      title: "Two grapes",
      difficulty: 5,
    });
    expect(edited.ok).toBe(true);
    expect((await show()).asks).toMatchObject([
      { title: "One grape", level: 2 },
    ]);
    await close();
  });

  test("leaves out private text, outcomes and IDs, and changes nothing", async () => {
    const { db, service, tryAsk, call, close } = await connect();
    const saved = tryAsk({ at: before(DAY), outcome: "partial" });
    const contents = () => JSON.stringify(service.exportSnapshot());
    const changes = () => db.prepare("SELECT total_changes() AS n").get();
    const [stored, changed] = [contents(), changes()];
    expect(stored.match(/PRIVATE [a-z ]+/g)).toEqual(
      expect.arrayContaining([
        "PRIVATE invitation",
        "PRIVATE category",
        "PRIVATE access tag",
        "PRIVATE access note",
        "PRIVATE flag",
        "PRIVATE exclusion",
        "PRIVATE note",
      ]),
    );
    const answer = JSON.stringify(await call());
    expect(changes()).toEqual(changed);
    expect(contents()).toBe(stored);
    expect(answer).not.toMatch(/PRIVATE|note|outcome|partial/i);
    for (const id of [saved.id, saved.draw_id, saved.prompt_snapshot.id])
      expect(answer).not.toContain(id);
    await close();
  });

  test("shows each account only its own asks", async () => {
    const [mine, other] = [await connect(), await connect()];
    mine.tryAsk({ at: before(DAY), title: "One grape" });
    expect((await mine.show()).total).toBe(1);
    expect(await other.show()).toMatchObject({ asks: [], total: 0 });
    await mine.close();
    await other.close();
  });
});
