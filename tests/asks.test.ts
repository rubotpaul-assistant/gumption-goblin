import {
  asksStaff,
  builtInAsks,
  GumptionService,
  openDatabase,
  type SavedPrompt,
} from "../src";
import { modalities, prohibitedFlags, promptInput } from "../src/domain";

const drawnOn = "2026-12-01T09:00:00.000Z";
const upgradedOn = "2026-12-24T09:00:00.000Z";
/** Asks an earlier release shipped and this one doesn't. */
const retiredAskIds = [1, 2, 3, 4, 5, 6].map((number) => `builtin-${number}`);
const noFilters = {
  min_difficulty: 1,
  max_difficulty: 5,
  excluded_safety_flags: [] as string[],
};

/** A database as the first release left it: six starter asks, migration 1. */
const firstReleaseDatabase = () => {
  const db = openDatabase(":memory:");
  for (const id of retiredAskIds) savePrompt(db, { id });
  return db;
};
const savePrompt = (
  db: ReturnType<typeof openDatabase>,
  changes: Partial<SavedPrompt> & { id: string },
) => {
  const saved: SavedPrompt = {
    title: `First ask ${changes.id}`,
    invitation_text: "Ask an adult friend for a small favor.",
    category: "social",
    difficulty: 1,
    modality: "text",
    accessibility_tags: [],
    accessibility_notes: null,
    active: true,
    safety_flags: [],
    exclusion_notes: null,
    origin: "built_in",
    created_at: drawnOn,
    updated_at: drawnOn,
    ...changes,
  };
  db.prepare("INSERT OR REPLACE INTO prompts VALUES (?,?,?,?,?)").run(
    saved.id,
    JSON.stringify(saved),
    saved.active ? 1 : 0,
    saved.created_at,
    saved.updated_at,
  );
  return saved;
};
const saveDraw = (
  db: ReturnType<typeof openDatabase>,
  promptId: string,
  beforeRating: number | null,
) =>
  db
    .prepare("INSERT INTO draws VALUES (?,?,?,?,?,?,?,?,?,?)")
    .run(
      "draw-1",
      promptId,
      JSON.stringify({ id: promptId, title: "As it was drawn" }),
      drawnOn,
      "active",
      beforeRating,
      null,
      null,
      drawnOn,
      drawnOn,
    );
const open = (db: ReturnType<typeof openDatabase>) =>
  new GumptionService(
    db,
    () => new Date(upgradedOn),
    () => 0,
  );
const prompts = (service: GumptionService) => {
  const listed = service.listPrompts();
  if (!listed.ok) throw new Error("list failed");
  return listed.data.items;
};
const find = (service: GumptionService, id: string) =>
  prompts(service).find((item) => item.id === id);

const commonWords = new Set(
  (
    "a adult an and any are ask at be call can counter desk email every for " +
    "friend from front has have how if in is it nobody of on or quiet shop so " +
    "store text that the their them they they'll this to waiting when who who's " +
    "will with you you've your"
  ).split(" "),
);
const words = (ask: { title: string; invitation_text: string }) =>
  new Set(
    `${ask.title} ${ask.invitation_text}`
      .toLowerCase()
      .match(/[a-z0-9']+/g)!
      .filter((word) => !commonWords.has(word)),
  );
/** Shared words as a part of all the words in two asks, from 0 to 1. */
const overlap = (
  one: Parameters<typeof words>[0],
  other: Parameters<typeof words>[0],
) => {
  const [a, b] = [words(one), words(other)];
  const shared = [...a].filter((word) => b.has(word)).length;
  return shared / (a.size + b.size - shared);
};

describe("built-in asks", () => {
  test("are valid, uniquely named and free of prohibited flags", () => {
    for (const { id, ...body } of builtInAsks) {
      expect(promptInput.safeParse(body).success, id).toBe(true);
      expect(
        body.safety_flags.filter((flag) =>
          (prohibitedFlags as readonly string[]).includes(flag),
        ),
        id,
      ).toEqual([]);
    }
    for (const key of ["id", "title", "invitation_text"] as const)
      expect(new Set(builtInAsks.map((item) => item[key])).size).toBe(
        builtInAsks.length,
      );
    expect(
      builtInAsks.filter((item) => retiredAskIds.includes(item.id)),
    ).toEqual([]);
  });

  test("number at least 150, spread over every level and way of asking", () => {
    expect(builtInAsks.length).toBeGreaterThanOrEqual(150);
    for (const difficulty of [1, 2, 3, 4, 5])
      expect(
        builtInAsks.filter((item) => item.difficulty === difficulty).length,
        `level ${difficulty}`,
      ).toBeGreaterThanOrEqual(15);
    for (const modality of modalities)
      expect(
        builtInAsks.filter((item) => item.modality === modality).length,
        modality,
      ).toBeGreaterThanOrEqual(15);
  });

  test("are different ideas, not one ask with a word swapped", () => {
    const close = builtInAsks.flatMap((one, index) =>
      builtInAsks
        .slice(index + 1)
        .filter((other) => overlap(one, other) >= 0.4)
        .map((other) => `${one.id} / ${other.id}`),
    );
    expect(close).toEqual([]);
  });

  test("don't repeat until half of them have gone by", () => {
    let minutes = 0;
    const service = new GumptionService(
      openDatabase(":memory:"),
      () => new Date(Date.parse(upgradedOn) + (minutes += 1) * 60_000),
      () => 0,
    );
    const half = Math.floor(builtInAsks.length / 2);
    const drawn = Array.from({ length: half * 3 }, () => {
      const draw = service.drawPrompt();
      if (!draw.ok) throw new Error("draw failed");
      service.skipPrompt(draw.data.id, null, false);
      return draw.data.prompt_id;
    });
    drawn.forEach((id, index) =>
      expect(drawn.slice(Math.max(0, index - half), index)).not.toContain(id),
    );
  });

  test.each([
    ...modalities.map((modality) => ({ allowed_modalities: [modality] })),
    ...[1, 2, 3, 4, 5].map((level) => ({
      min_difficulty: level,
      max_difficulty: level,
    })),
    ...modalities.map((modality) => ({
      allowed_modalities: [modality],
      excluded_safety_flags: [asksStaff],
    })),
    ...[1, 2, 3, 4, 5].map((level) => ({
      min_difficulty: level,
      max_difficulty: level,
      excluded_safety_flags: [asksStaff],
    })),
  ])("leave something to draw with %j", (filters) => {
    const service = open(openDatabase(":memory:"));
    service.updatePreferences({ ...noFilters, ...filters });
    expect(service.drawPrompt()).toMatchObject({ ok: true });
  });

  test("can leave out people at work", () => {
    const service = open(openDatabase(":memory:"));
    service.updatePreferences({ excluded_safety_flags: [asksStaff] });
    for (let index = 0; index < builtInAsks.length; index += 1) {
      const draw = service.drawPrompt();
      if (!draw.ok) throw new Error("draw failed");
      expect(draw.data.prompt_snapshot.safety_flags).not.toContain(asksStaff);
      service.skipPrompt(draw.data.id, null, false);
    }
  });
});

describe("moving an account off the first starter asks", () => {
  test("archives the untouched ones and adds the new set", () => {
    const service = open(firstReleaseDatabase());
    for (const id of retiredAskIds)
      expect(find(service, id)).toMatchObject({
        active: false,
        updated_at: upgradedOn,
      });
    expect(
      prompts(service)
        .filter((item) => item.active)
        .map((item) => item.id)
        .sort(),
    ).toEqual(builtInAsks.map((item) => item.id).sort());
  });

  test("keeps asks the person wrote, reworded or already archived", () => {
    const db = firstReleaseDatabase();
    const kept = [
      savePrompt(db, { id: "their-own", origin: "custom" }),
      savePrompt(db, {
        id: "builtin-2",
        title: "Reworded",
        updated_at: "2026-12-02T09:00:00.000Z",
      }),
      savePrompt(db, {
        id: "builtin-3",
        active: false,
        updated_at: "2026-12-03T09:00:00.000Z",
      }),
    ];
    const service = open(db);
    for (const before of kept) expect(find(service, before.id)).toEqual(before);
  });

  test("leaves attempts and preferences as they were", () => {
    const db = firstReleaseDatabase();
    db.prepare("INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?,?,?)").run(
      "attempt-1",
      "draw-0",
      JSON.stringify({ id: "builtin-1", title: "As it was tried" }),
      drawnOn,
      3,
      1,
      "yes",
      "They said yes.",
      drawnOn,
      drawnOn,
    );
    db.prepare("INSERT INTO preferences VALUES (1,?,?)").run(
      JSON.stringify({ max_difficulty: 2 }),
      drawnOn,
    );
    const service = open(db);
    expect(service.getAttempt("attempt-1")).toMatchObject({
      ok: true,
      data: {
        prompt_snapshot: { title: "As it was tried" },
        outcome: "yes",
        note: "They said yes.",
        updated_at: drawnOn,
      },
    });
    expect(service.getPreferences()).toEqual({
      ok: true,
      data: { max_difficulty: 2 },
    });
  });

  test("sets aside a drawn ask that nobody has started", () => {
    const db = firstReleaseDatabase();
    saveDraw(db, "builtin-1", null);
    const service = open(db);
    expect(service.getDraw("draw-1")).toMatchObject({
      ok: true,
      data: {
        status: "skipped",
        skip_reason: "ask_retired",
        skipped_at: upgradedOn,
      },
    });
    const next = service.drawPrompt();
    if (!next.ok) throw new Error("draw failed");
    expect(retiredAskIds).not.toContain(next.data.prompt_id);
  });

  test.each([
    ["a started round", "builtin-1", 0],
    ["a drawn ask the person wrote", "their-own", null],
  ])("keeps %s as the current challenge", (_name, promptId, before) => {
    const db = firstReleaseDatabase();
    savePrompt(db, { id: "their-own", origin: "custom" });
    saveDraw(db, promptId, before);
    expect(open(db).getCurrentPrompt()).toMatchObject({
      ok: true,
      data: { id: "draw-1", status: "active", before_rating: before },
    });
  });

  test("leaves an old ask alone once someone brings it back", () => {
    const db = firstReleaseDatabase();
    open(db).updatePrompt("builtin-1", { active: true });
    expect(find(open(db), "builtin-1")).toMatchObject({ active: true });
  });

  test("updates the wording of an untouched ask and keeps an edited one", () => {
    const db = openDatabase(":memory:");
    const [first, second] = builtInAsks;
    savePrompt(db, { id: first!.id, title: "Older wording" });
    savePrompt(db, {
      id: second!.id,
      title: "Their wording",
      updated_at: "2026-12-02T09:00:00.000Z",
    });
    const service = open(db);
    expect(find(service, first!.id)).toEqual({
      ...first,
      origin: "built_in",
      created_at: drawnOn,
      updated_at: drawnOn,
    });
    expect(find(service, second!.id)).toMatchObject({ title: "Their wording" });
  });

  test("deleting everything brings back only the new asks", () => {
    const service = open(firstReleaseDatabase());
    service.deleteAllData("DELETE_ALL_USER_DATA");
    expect(prompts(service).map((item) => item.id)).toEqual(
      builtInAsks.map((item) => item.id).sort(),
    );
  });
});

describe("paging through prompts", () => {
  test("reaches every prompt once, and returns them all without a limit", () => {
    const db = openDatabase(":memory:");
    savePrompt(db, { id: "their-own", origin: "custom" });
    const service = open(db);
    const paged: string[] = [];
    let cursor: string | undefined;
    do {
      const page = service.listPrompts({ limit: 50, cursor });
      if (!page.ok) throw new Error("list failed");
      expect(page.data.items.length).toBeLessThanOrEqual(50);
      paged.push(...page.data.items.map((item) => item.id));
      cursor = page.data.next_cursor ?? undefined;
    } while (cursor);
    expect(paged).toEqual(prompts(service).map((item) => item.id));
    expect(paged).toHaveLength(builtInAsks.length + 1);
  });

  test("rejects a cursor it didn't issue", () => {
    expect(
      open(openDatabase(":memory:")).listPrompts({ limit: 5, cursor: "nope" }),
    ).toMatchObject({ ok: false, error: { field: "cursor" } });
  });
});
