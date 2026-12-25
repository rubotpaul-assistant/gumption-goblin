import { createHash } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import {
  buildDashboard,
  createMcpServer,
  dashboardLink,
  dashboardPage,
  dashboardSummary,
  GumptionService,
  openDatabase,
  type DashboardInput,
  type TriedAsk,
} from "../src";
import { failure, type Outcome } from "../src/domain";

// The page is built in Geoffe-Ga/geoffe-gallinger (workshop-dashboard/). Copy a
// new build here and update this hash together; don't edit the copy.
const pageSha256 =
  "1f86c17f3c68bd01d43ee79e345335ea212faa134b65da1362efd8df0180a134";

const ask = (
  attempted_at: string,
  outcome: TriedAsk["outcome"] = "no",
  title = "Half a stamp",
  difficulty = 1,
): TriedAsk => ({ attempted_at, outcome, title, difficulty });
const build = (input: Partial<DashboardInput> = {}) =>
  buildDashboard({
    tried: [],
    nextAsk: null,
    timezone: "UTC",
    now: new Date("2026-03-10T12:00:00Z"),
    ...input,
  });
const streak = (...times: string[]) =>
  build({ tried: times.map((time) => ask(time)) }).streak.days;

test("the page is an unedited copy", () => {
  expect(createHash("sha256").update(dashboardPage()).digest("hex")).toBe(
    pageSha256,
  );
});

describe("the dashboard", () => {
  test("shows the streak, the next ask and the asks tried", () => {
    const dashboard = build({
      tried: [
        ask("2026-03-10T09:00:00Z", "no", "Half a stamp", 2),
        ask("2026-03-09T18:00:00Z", "partial", "Every Saturday", 4),
        ask("2026-03-09T09:00:00Z", "yes", "A burger refill", 3),
        ask("2026-03-01T09:00:00Z", "no_response", "A very quiet podcast", 1),
      ],
      nextAsk: "Ask someone for a book tip.",
    });
    expect(dashboard).toEqual({
      version: 1,
      goblin: "gumption",
      empty: false,
      main: { value: "2", label: "days in a row" },
      line: "4 asks tried, 1 with no answer",
      bubbles: [
        { glyph: "step1", value: "2", label: "easy" },
        { glyph: "step2", value: "1", label: "medium" },
        { glyph: "step3", value: "1", label: "hard" },
      ],
      action: { label: "I asked", say: "I made my ask. Let's record it." },
      link: dashboardLink,
      streak: { days: 2 },
      next: { text: "Ask someone for a book tip." },
      list: {
        done: [
          { title: "Half a stamp", mark: "no" },
          { title: "Every Saturday", mark: "partly" },
          { title: "A burger refill", mark: "yes" },
          { title: "A very quiet podcast", mark: null },
        ],
        done_total: 4,
      },
    });
    expect(dashboardSummary(dashboard)).toBe(
      `2 days in a row, 4 asks tried. Next ask: Ask someone for a book tip. Dashboard: ${dashboardLink}`,
    );
  });

  test("counts levels 1 and 2 as easy, 3 as medium, 4 and 5 as hard", () => {
    const tally = (...levels: number[]) =>
      build({
        tried: levels.map((level) =>
          ask("2026-03-10T09:00:00Z", "no", "Half a stamp", level),
        ),
      }).bubbles.map(({ label, value }) => [label, value]);
    const tallied = (easy: string, medium: string, hard: string) => [
      ["easy", easy],
      ["medium", medium],
      ["hard", hard],
    ];
    expect(tally(1)).toEqual(tallied("1", "0", "0"));
    expect(tally(2)).toEqual(tallied("1", "0", "0"));
    expect(tally(3)).toEqual(tallied("0", "1", "0"));
    expect(tally(4)).toEqual(tallied("0", "0", "1"));
    expect(tally(5)).toEqual(tallied("0", "0", "1"));
    expect(tally(1, 2, 2, 3, 3, 5)).toEqual(tallied("3", "2", "1"));
  });

  test("uses the singular for one day and one ask", () => {
    const dashboard = build({ tried: [ask("2026-03-10T09:00:00Z")] });
    expect(dashboard.main).toEqual({ value: "1", label: "day in a row" });
    expect(dashboard.line).toBe("1 ask tried so far");
    expect(dashboardSummary(dashboard)).toBe(
      `1 day in a row, 1 ask tried. Dashboard: ${dashboardLink}`,
    );
  });

  test("is calm when nothing has been tried", () => {
    const empty = build();
    expect(empty).toEqual({
      version: 1,
      goblin: "gumption",
      empty: true,
      main: null,
      line: "No asks yet, and no rush",
      bubbles: [],
      action: { label: "Draw an ask", say: "Draw me a new ask." },
      link: dashboardLink,
      streak: { days: 0 },
      next: null,
    });
    expect(dashboardSummary(empty)).toBe(
      `No asks yet, and no rush. Dashboard: ${dashboardLink}`,
    );
    const drawn = build({ nextAsk: "Ask for a window seat" });
    expect(drawn).toMatchObject({
      empty: true,
      next: { text: "Ask for a window seat" },
      action: { label: "I asked" },
    });
    expect(dashboardSummary(drawn)).toContain(
      "Next ask: Ask for a window seat. Dashboard:",
    );
  });

  test("offers a first day when no streak is running", () => {
    const dashboard = build({ tried: [ask("2026-03-08T09:00:00Z")] });
    expect(dashboard.streak).toEqual({ days: 0 });
    expect(dashboard.main).toEqual({ value: "Day 1", label: "when you like" });
    expect(dashboardSummary(dashboard)).toMatch(/^1 ask tried\. /);
  });

  test("keeps yesterday's streak while today is unfinished", () => {
    expect(streak("2026-03-09T09:00:00Z", "2026-03-08T09:00:00Z")).toBe(2);
    expect(streak("2026-03-10T09:00:00Z", "2026-03-08T09:00:00Z")).toBe(1);
    expect(streak("2026-03-10T09:00:00Z", "2026-03-10T08:00:00Z")).toBe(1);
  });

  test("counts days in the account's time zone, across a clock change", () => {
    // 11:30 PM on March 7, 8 and 9 in Los Angeles; clocks changed on the 8th.
    const tried = [
      ask("2026-03-10T06:30:00Z"),
      ask("2026-03-09T06:30:00Z"),
      ask("2026-03-08T07:30:00Z"),
    ];
    const now = new Date("2026-03-10T06:45:00Z");
    const timezone = "America/Los_Angeles";
    expect(build({ tried, now, timezone }).streak.days).toBe(3);
    // Half an hour later it is the next day there, with nothing tried yet.
    const later = new Date("2026-03-10T07:15:00Z");
    expect(build({ tried, now: later, timezone }).streak.days).toBe(3);
  });

  test("lists the newest twenty and keeps long or odd words whole", () => {
    const title = `<b>${"x".repeat(113)}</b>`;
    const tried = Array.from({ length: 1234 }, () =>
      ask("2026-03-10T09:00:00Z", "no", title),
    );
    const nextAsk = "Ask for\n\n“half” a <i>stamp</i> & a smile!";
    const dashboard = build({ tried, nextAsk });
    expect(dashboard.line).toBe("1,234 asks tried so far");
    expect(dashboard.bubbles[0]!.value).toBe("1,234");
    expect(dashboard.list!.done).toHaveLength(20);
    expect(dashboard.list!.done[0]).toEqual({ title, mark: "no" });
    expect(dashboard.list!.done_total).toBe(1234);
    expect(dashboard.next).toEqual({ text: nextAsk });
    expect(dashboardSummary(dashboard)).toContain(
      "Next ask: Ask for “half” a <i>stamp</i> & a smile! Dashboard:",
    );
  });
});

describe("gumption_show_dashboard", () => {
  const connect = async () => {
    const db = openDatabase(":memory:");
    let now = new Date("2026-03-10T06:30:00Z");
    const service = new GumptionService(
      db,
      () => now,
      () => 0,
    );
    const server = createMcpServer(service);
    const client = new Client({ name: "dashboard-test", version: "1" });
    const [local, remote] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(remote), client.connect(local)]);
    const tryAsk = (attempted_at: string, outcome: Outcome) => {
      const draw = service.drawPrompt();
      if (!draw.ok) throw new Error("draw failed");
      service.rateBefore(draw.data.id, 4);
      const saved = service.completeAttempt(draw.data.id, {
        attempted_at,
        after_rating: 3,
        outcome,
        note: "PRIVATE NOTE",
      });
      if (!saved.ok) throw new Error("attempt failed");
      return saved.data.prompt_snapshot;
    };
    return {
      db,
      service,
      client,
      tryAsk,
      setNow: (iso: string) => {
        now = new Date(iso);
      },
      show: (args = {}) =>
        client.callTool({ name: "gumption_show_dashboard", arguments: args }),
      close: async () => {
        await client.close();
        await server.close();
        db.close();
      },
    };
  };

  test("leads a chat to the page that draws it", async () => {
    const { client, close } = await connect();
    const { tools } = await client.listTools();
    const tool = tools.find(({ name }) => name === "gumption_show_dashboard")!;
    const uri = "ui://gumption-goblin/dashboard.html";
    expect(tool).toMatchObject({
      title: "Show the dashboard",
      annotations: { readOnlyHint: true },
      _meta: { ui: { resourceUri: uri } },
    });
    expect(tool.inputSchema.required ?? []).toEqual([]);
    expect(client.getInstructions()).toContain("gumption_show_dashboard");

    const { resources } = await client.listResources();
    expect(resources.map((resource) => resource.uri)).toEqual([uri]);
    const { contents } = await client.readResource({ uri });
    expect(contents).toEqual([
      {
        uri,
        mimeType: "text/html;profile=mcp-app",
        text: dashboardPage(),
        _meta: { ui: { prefersBorder: false } },
      },
    ]);
    await close();
  });

  test("draws an empty account without drawing an ask", async () => {
    const { db, show, close } = await connect();
    const changes = () => db.prepare("SELECT total_changes() AS n").get();
    const before = changes();
    const result = await show();
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual(build());
    expect(changes()).toEqual(before);
    expect(db.prepare("SELECT * FROM draws").all()).toEqual([]);
    await close();
  });

  test("shows tried asks newest first, in local days, without notes or ratings", async () => {
    const { db, service, setNow, tryAsk, show, close } = await connect();
    service.updatePreferences({ timezone: "America/Los_Angeles" });
    const older = tryAsk("2026-03-09T06:30:00Z", "yes");
    const newer = tryAsk("2026-03-10T06:30:00Z", "no_response");
    tryAsk("2026-03-10T06:40:00Z", "not_attempted");
    setNow("2026-03-10T07:15:00Z");
    const next = service.drawPrompt();
    if (!next.ok) throw new Error("draw failed");
    const text = next.data.prompt_snapshot.invitation_text;

    const changes = () => db.prepare("SELECT total_changes() AS n").get();
    const before = changes();
    const result = await show();
    expect(changes()).toEqual(before);
    expect(result.structuredContent).toEqual(
      build({
        tried: [
          ask(
            "2026-03-10T06:30:00Z",
            "no_response",
            newer.title,
            newer.difficulty,
          ),
          ask("2026-03-09T06:30:00Z", "yes", older.title, older.difficulty),
        ],
        nextAsk: text,
        timezone: "America/Los_Angeles",
        now: new Date("2026-03-10T07:15:00Z"),
      }),
    );
    expect(result.structuredContent).toMatchObject({
      streak: { days: 2 },
      next: { text },
    });
    expect(result.content).toEqual([
      {
        type: "text",
        text: `2 days in a row, 2 asks tried. Next ask: ${text} Dashboard: ${dashboardLink}`,
      },
    ]);
    expect(JSON.stringify(result)).not.toMatch(/PRIVATE|note|rating/i);
    await close();
  });

  test("keeps the level an ask had when it was tried", async () => {
    const { service, tryAsk, show, close } = await connect();
    const { id, title, difficulty } = tryAsk("2026-03-10T06:00:00Z", "no");
    const edited = service.updatePrompt(id, {
      difficulty: difficulty > 3 ? 1 : 5,
    });
    expect(edited.ok).toBe(true);
    expect((await show()).structuredContent).toMatchObject({
      bubbles: build({
        tried: [ask("2026-03-10T06:00:00Z", "no", title, difficulty)],
      }).bubbles,
    });
    await close();
  });

  test("counts days in the time zone it is given when none was ever set", async () => {
    const { service, setNow, tryAsk, show, close } = await connect();
    // Monday at 9 AM and Tuesday at 6 PM in Los Angeles.
    tryAsk("2026-03-09T16:00:00Z", "no");
    tryAsk("2026-03-11T01:00:00Z", "yes");
    setNow("2026-03-11T01:30:00Z");
    const days = async (args?: object) =>
      (await show(args)).structuredContent as { streak: { days: number } };
    expect((await days()).streak.days).toBe(1);
    const there = { timezone: "America/Los_Angeles" };
    expect((await days(there)).streak.days).toBe(2);
    expect((await show({ timezone: "Nowhere/Land" })).isError).toBe(true);
    expect(service.getPreferences()).toMatchObject({
      data: { timezone: "UTC" },
    });
    await close();
  });

  test("returns the usual error when the account can't be read", async () => {
    const { service, show, close } = await connect();
    service.getDashboard = () =>
      failure("INTEGRATION_UNAVAILABLE", "Preferences could not be read");
    expect(await show()).toMatchObject({
      isError: true,
      structuredContent: { ok: false },
    });
    await close();
  });
});
