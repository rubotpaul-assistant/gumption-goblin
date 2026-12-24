import {
  asksStaff,
  builtInAsks,
  GumptionService,
  openDatabase,
  retiredAskIds,
  type SavedPrompt,
} from "../src";
import { modalities, prohibitedFlags, promptInput } from "../src/domain";

const drawnOn = "2026-12-01T09:00:00.000Z";
const upgradedOn = "2026-12-24T09:00:00.000Z";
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

  test("outnumber the last-ten rule, so an unfiltered draw doesn't repeat", () => {
    const service = open(openDatabase(":memory:"));
    const drawn = Array.from({ length: 11 }, () => {
      const draw = service.drawPrompt();
      if (!draw.ok) throw new Error("draw failed");
      service.skipPrompt(draw.data.id, null, false);
      return draw.data.prompt_id;
    });
    expect(new Set(drawn).size).toBe(11);
  });

  test.each([
    ...modalities.map((modality) => ({ allowed_modalities: [modality] })),
    ...[1, 2, 3, 4, 5].map((level) => ({
      min_difficulty: level,
      max_difficulty: level,
    })),
    ...[1, 2, 4].map((level) => ({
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

  test("runs once, so an old ask someone brings back stays", () => {
    const db = firstReleaseDatabase();
    const service = open(db);
    // Make it look untouched, so only the migration record can protect it.
    service.updatePrompt("builtin-1", { active: true });
    db.prepare("UPDATE prompts SET created_at=updated_at WHERE id=?").run(
      "builtin-1",
    );
    expect(find(open(db), "builtin-1")).toMatchObject({ active: true });
  });

  test("deleting everything brings back only the new asks", () => {
    const service = open(firstReleaseDatabase());
    service.deleteAllData("DELETE_ALL_USER_DATA");
    expect(prompts(service).map((item) => item.id)).toEqual(
      builtInAsks.map((item) => item.id).sort(),
    );
  });
});
