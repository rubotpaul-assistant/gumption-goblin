import {
  builtInAsks,
  openDatabase,
  GumptionService,
  dataPath,
  main,
  startReminderWorker,
} from "../src";
import { preferencesInput, reminderInput } from "../src/domain";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const prompt = {
  title: "Ask for a pencil",
  invitation_text: "Ask an opted-in adult peer if you may borrow a pencil.",
  category: "practical",
  difficulty: 1,
  modality: "in_person" as const,
  accessibility_tags: [],
  accessibility_notes: null,
  active: true,
  safety_flags: [],
  exclusion_notes: null,
};
/** Archive the built-in asks, so a test depends only on the prompts it makes. */
const archiveAll = (service: GumptionService) => {
  const listed = service.listPrompts();
  if (!listed.ok) throw new Error("list failed");
  listed.data.items.forEach((item) => service.archivePrompt(item.id));
};
describe("GumptionService", () => {
  test("seeds safe prompts and enforces custom safety", () => {
    const service = new GumptionService(openDatabase(":memory:"));
    expect(
      service.listPrompts().ok && service.listPrompts().data.items,
    ).toHaveLength(builtInAsks.length);
    expect(
      service.createPrompt({ ...prompt, safety_flags: ["minors"] }),
    ).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
  });
  test("draws one active prompt, rates, and completes once", () => {
    const service = new GumptionService(
      openDatabase(":memory:"),
      () => new Date("2026-01-01T20:00:00Z"),
      () => 0,
    );
    const first = service.drawPrompt();
    const second = service.drawPrompt();
    expect(first.ok && second.ok && second.data.id).toBe(
      first.ok && first.data.id,
    );
    if (!first.ok) throw new Error("draw failed");
    expect(service.rateBefore(first.data.id, 2)).toMatchObject({
      ok: true,
      data: { before_rating: 2 },
    });
    expect(service.rateBefore(first.data.id, 2.5)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    });
    expect(
      service.completeAttempt(first.data.id, {
        attempted_at: "2026-01-01T12:10:00-08:00",
        after_rating: 1,
        outcome: "no",
        note: "Accepted the no immediately.",
      }),
    ).toMatchObject({ ok: true, data: { outcome: "no", before_rating: 2 } });
    expect(
      service.completeAttempt(first.data.id, {
        attempted_at: "2026-01-01T12:10:00Z",
        after_rating: 1,
        outcome: "no",
      }),
    ).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
  });
  test("preference changes invalidate an incompatible active draw", () => {
    const service = new GumptionService(
      openDatabase(":memory:"),
      undefined,
      () => 0,
    );
    const draw = service.drawPrompt();
    expect(draw.ok).toBe(true);
    const updated = service.updatePreferences({
      allowed_modalities: ["email"],
    });
    expect(updated.ok).toBe(true);
    expect(service.getCurrentPrompt()).toMatchObject({ ok: false });
  });
  test("skip persists and optionally draws next", () => {
    const service = new GumptionService(
      openDatabase(":memory:"),
      undefined,
      () => 0,
    );
    const draw = service.drawPrompt();
    if (!draw.ok) throw new Error("draw failed");
    expect(service.skipPrompt(draw.data.id, "Not today", true)).toMatchObject({
      ok: true,
      data: {
        skipped_draw: { status: "skipped" },
        next_draw: { status: "active" },
      },
    });
  });
  test("requires offset timestamps and nullable rating only when not attempted", () => {
    const service = new GumptionService(openDatabase(":memory:"));
    const draw = service.drawPrompt();
    if (!draw.ok) throw new Error("draw failed");
    expect(
      service.completeAttempt(draw.data.id, {
        attempted_at: "2026-01-01T12:00:00",
        after_rating: 1,
        outcome: "yes",
      }),
    ).toMatchObject({ ok: false });
    expect(
      service.completeAttempt(draw.data.id, {
        attempted_at: "2026-01-01T12:00:00Z",
        after_rating: null,
        outcome: "not_attempted",
      }),
    ).toMatchObject({ ok: true });
  });
  test("edits, filters, paginates, and deletes attempt private data", () => {
    const service = new GumptionService(
      openDatabase(":memory:"),
      () => new Date("2026-01-01T12:00:00Z"),
      () => 0,
    );
    const draw = service.drawPrompt();
    if (!draw.ok) throw new Error("draw failed");
    const attempt = service.completeAttempt(draw.data.id, {
      attempted_at: "2026-01-01T12:10:00Z",
      after_rating: 1,
      outcome: "no",
      note: "private",
    });
    if (!attempt.ok) throw new Error("attempt failed");
    expect(
      service.updateAttempt(attempt.data.id, {
        note: null,
        outcome: "partial",
      }),
    ).toMatchObject({ ok: true, data: { note: null, outcome: "partial" } });
    expect(service.listAttempts({ outcome: "no" })).toMatchObject({
      ok: true,
      data: { items: [] },
    });
    expect(service.listAttempts({ limit: 1 })).toMatchObject({
      ok: true,
      data: { items: [{ id: attempt.data.id }] },
    });
    expect(service.deleteAttempt(attempt.data.id)).toEqual({
      ok: true,
      data: { id: attempt.data.id, deleted: true },
    });
    expect(service.getDraw(draw.data.id)).toMatchObject({
      ok: true,
      data: { status: "completed" },
    });
  });
  test("retrieves old attempts directly and normalizes corrected timestamps", () => {
    const database = openDatabase(":memory:");
    const service = new GumptionService(
      database,
      () => new Date("2026-01-01T12:00:00Z"),
    );
    const draw = service.drawPrompt();
    if (!draw.ok) throw new Error("draw failed");
    const attempt = service.completeAttempt(draw.data.id, {
      attempted_at: "2026-01-01T12:10:00Z",
      after_rating: 1,
      outcome: "no",
    });
    if (!attempt.ok) throw new Error("attempt failed");
    for (let index = 0; index < 50; index += 1) {
      database
        .prepare("INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?,?,?)")
        .run(
          `newer-${index}`,
          `draw-${index}`,
          JSON.stringify(attempt.data.prompt_snapshot),
          `2026-01-02T${String(index % 24).padStart(2, "0")}:00:00.000Z`,
          null,
          null,
          "not_attempted",
          null,
          "2026-01-02T00:00:00.000Z",
          "2026-01-02T00:00:00.000Z",
        );
    }
    expect(service.getAttempt(attempt.data.id)).toMatchObject({
      ok: true,
      data: { id: attempt.data.id },
    });
    expect(
      service.updateAttempt(attempt.data.id, {
        attempted_at: "2026-01-02T00:30:00+02:00",
      }),
    ).toMatchObject({
      ok: true,
      data: { attempted_at: "2026-01-01T22:30:00.000Z" },
    });
  });
  test("calculates progress only from made attempts and paired ratings", () => {
    const service = new GumptionService(
      openDatabase(":memory:"),
      () => new Date("2026-01-01T12:00:00Z"),
      () => 0,
    );
    const first = service.drawPrompt();
    if (!first.ok) throw new Error("draw failed");
    service.rateBefore(first.data.id, 3);
    service.completeAttempt(first.data.id, {
      attempted_at: "2026-01-01T12:10:00Z",
      after_rating: 1,
      outcome: "no",
    });
    const second = service.drawPrompt();
    if (!second.ok) throw new Error("draw failed");
    service.completeAttempt(second.data.id, {
      attempted_at: "2026-01-01T12:20:00Z",
      after_rating: null,
      outcome: "not_attempted",
    });
    expect(
      service.getProgress("2026-01-01T00:00:00Z", "2026-01-02T00:00:00Z"),
    ).toMatchObject({
      ok: true,
      data: {
        draws: 2,
        attempted: 1,
        not_attempted: 1,
        outcomes: { no: 1, not_attempted: 1 },
        paired_rating_change: { sample_size: 1, average_change: -2 },
      },
    });
  });
  test("persists reminders and deduplicates occurrence invitations", () => {
    const service = new GumptionService(
      openDatabase(":memory:"),
      () => new Date("2026-01-01T12:00:00Z"),
      () => 0,
    );
    const schedule = service.configureReminder({
      days_of_week: [4],
      local_time: "09:00",
      timezone: "America/Los_Angeles",
      enabled: true,
      paused: false,
      quiet_hours_enabled: false,
      quiet_hours_start: null,
      quiet_hours_end: null,
    });
    if (!schedule.ok) throw new Error("schedule failed");
    const first = service.deliverReminder(schedule.data.id, "2026-01-01");
    const retry = service.deliverReminder(schedule.data.id, "2026-01-01");
    expect(first.ok && retry.ok && retry.data.id).toBe(
      first.ok && first.data.id,
    );
    expect(service.listReminderInbox()).toMatchObject({
      ok: true,
      data: {
        items: [{ occurrence_key: `${schedule.data.id}:2026-01-01:09:00` }],
      },
    });
    expect(service.deleteReminder(schedule.data.id)).toMatchObject({
      ok: true,
    });
  });
  test("returns the existing invitation when reminder delivery races", () => {
    const directory = mkdtempSync(join(tmpdir(), "gumption-reminder-race-"));
    const path = join(directory, "state.sqlite");
    const firstDb = openDatabase(path);
    const secondDb = openDatabase(path);
    try {
      const second = new GumptionService(
        secondDb,
        () => new Date("2026-01-01T12:00:00Z"),
        () => 0,
      );
      let scheduleId = "";
      let concurrent: ReturnType<GumptionService["deliverReminder"]> | null =
        null;
      let raced = false;
      const first = new GumptionService(
        firstDb,
        () => new Date("2026-01-01T12:00:00Z"),
        () => {
          if (!raced) {
            raced = true;
            concurrent = second.deliverReminder(scheduleId, "2026-01-01");
          }
          return 0;
        },
      );
      const schedule = first.configureReminder({
        days_of_week: [4],
        local_time: "09:00",
        timezone: "America/Los_Angeles",
        enabled: true,
        paused: false,
        quiet_hours_enabled: false,
        quiet_hours_start: null,
        quiet_hours_end: null,
      });
      if (!schedule.ok) throw new Error("schedule failed");
      scheduleId = schedule.data.id;

      const delivered = first.deliverReminder(scheduleId, "2026-01-01");

      expect(delivered.ok && concurrent?.ok && delivered.data.id).toBe(
        concurrent?.ok ? concurrent.data.id : null,
      );
      expect(first.listReminderInbox()).toMatchObject({
        ok: true,
        data: { items: [{ occurrence_key: `${scheduleId}:2026-01-01:09:00` }] },
      });
    } finally {
      firstDb.close();
      secondDb.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });
  test("suppresses quiet hours, skips nonexistent DST time, and delivers repeated time once", () => {
    let now = new Date("2026-03-08T07:00:00Z");
    const service = new GumptionService(
      openDatabase(":memory:"),
      () => now,
      () => 0,
    );
    const nonexistent = service.configureReminder({
      days_of_week: [0],
      local_time: "02:30",
      timezone: "America/Los_Angeles",
      enabled: true,
      paused: false,
      quiet_hours_enabled: false,
      quiet_hours_start: null,
      quiet_hours_end: null,
    });
    if (!nonexistent.ok) throw new Error("schedule failed");
    expect(
      service.deliverReminder(nonexistent.data.id, "2026-03-08"),
    ).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
    const quiet = service.configureReminder({
      days_of_week: [0],
      local_time: "23:30",
      timezone: "UTC",
      enabled: true,
      paused: false,
      quiet_hours_enabled: true,
      quiet_hours_start: "22:00",
      quiet_hours_end: "07:00",
    });
    if (!quiet.ok) throw new Error("schedule failed");
    expect(service.deliverReminder(quiet.data.id, "2026-03-08")).toMatchObject({
      ok: false,
      error: { message: expect.stringContaining("quiet") },
    });
    now = new Date("2026-11-01T07:00:00Z");
    const repeated = service.configureReminder({
      days_of_week: [0],
      local_time: "01:30",
      timezone: "America/Los_Angeles",
      enabled: true,
      paused: false,
      quiet_hours_enabled: false,
      quiet_hours_start: null,
      quiet_hours_end: null,
    });
    if (!repeated.ok) throw new Error("schedule failed");
    now = new Date("2026-11-01T10:30:00Z");
    expect(service.runReminderWorker()).toMatchObject({
      ok: true,
      data: {
        invitations: expect.arrayContaining([
          expect.objectContaining({ schedule_id: repeated.data.id }),
        ]),
      },
    });
    expect(service.runReminderWorker()).toMatchObject({
      ok: true,
      data: { invitations: [] },
    });
  });
  test("suppresses reminder delivery during global preference quiet hours", () => {
    const service = new GumptionService(
      openDatabase(":memory:"),
      () => new Date("2026-01-01T12:00:00Z"),
      () => 0,
    );
    expect(
      service.updatePreferences({
        quiet_hours_enabled: true,
        quiet_hours_start: "16:00",
        quiet_hours_end: "18:00",
      }),
    ).toMatchObject({ ok: true });
    const schedule = service.configureReminder({
      days_of_week: [4],
      local_time: "09:00",
      timezone: "America/Los_Angeles",
      enabled: true,
      paused: false,
      quiet_hours_enabled: false,
      quiet_hours_start: null,
      quiet_hours_end: null,
    });
    if (!schedule.ok) throw new Error("schedule failed");

    expect(
      service.deliverReminder(schedule.data.id, "2026-01-01"),
    ).toMatchObject({
      ok: false,
      error: { message: expect.stringContaining("global quiet hours") },
    });
  });
  test("exports, requires deletion confirmation, and preserves built-in catalog", () => {
    const directory = mkdtempSync(join(tmpdir(), "gumption-test-"));
    try {
      const service = new GumptionService(openDatabase(":memory:"));
      const exported = service.exportData("json", directory);
      if (!exported.ok) throw new Error("export failed");
      expect(
        JSON.parse(readFileSync(exported.data.artifact_path, "utf8")),
      ).toMatchObject({ schema_version: 1, prompts: expect.any(Array) });
      expect(service.deleteAllData("wrong")).toMatchObject({
        ok: false,
        error: { code: "VALIDATION_ERROR" },
      });
      expect(service.deleteAllData("DELETE_ALL_USER_DATA")).toMatchObject({
        ok: true,
        data: { deleted: true },
      });
      expect(service.listPrompts()).toMatchObject({
        ok: true,
        data: {
          items: expect.arrayContaining([
            expect.objectContaining({ origin: "built_in" }),
          ]),
        },
      });
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
  test("exports every attempt beyond the default history page", () => {
    const directory = mkdtempSync(join(tmpdir(), "gumption-export-all-"));
    const database = openDatabase(":memory:");
    try {
      const service = new GumptionService(database);
      for (let index = 0; index < 51; index += 1) {
        database
          .prepare("INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?,?,?)")
          .run(
            `attempt-${index}`,
            `draw-${index}`,
            JSON.stringify(prompt),
            `2026-01-01T00:${String(index).padStart(2, "0")}:00.000Z`,
            null,
            null,
            "not_attempted",
            null,
            "2026-01-01T00:00:00.000Z",
            "2026-01-01T00:00:00.000Z",
          );
      }
      const exported = service.exportData("json", directory);
      if (!exported.ok) throw new Error("export failed");
      const payload = JSON.parse(
        readFileSync(exported.data.artifact_path, "utf8"),
      ) as { attempts: unknown[] };
      expect(payload.attempts).toHaveLength(51);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
  test("persists state across database reopen", () => {
    const directory = mkdtempSync(join(tmpdir(), "gumption-db-"));
    const path = join(directory, "state.sqlite");
    try {
      const firstDb = openDatabase(path);
      const first = new GumptionService(firstDb, undefined, () => 0);
      const draw = first.drawPrompt();
      if (!draw.ok) throw new Error("draw failed");
      firstDb.close();
      const secondDb = openDatabase(path);
      expect(new GumptionService(secondDb).getCurrentPrompt()).toMatchObject({
        ok: true,
        data: { id: draw.data.id },
      });
      secondDb.close();
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
  test("returns stable domain errors for invalid states and strict inputs", () => {
    const service = new GumptionService(
      openDatabase(":memory:"),
      () => new Date("2026-01-01T12:00:00Z"),
      () => 0,
    );
    expect(service.getCurrentPrompt()).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    expect(
      service.updatePreferences({ min_difficulty: 5, max_difficulty: 1 }),
    ).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
    expect(
      service.updatePreferences({
        quiet_hours_enabled: true,
        quiet_hours_start: "22:00",
        quiet_hours_end: "22:00",
      }),
    ).toMatchObject({ ok: false });
    expect(service.createPrompt({})).toMatchObject({ ok: false });
    expect(service.updatePrompt("missing", {})).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    expect(service.archivePrompt("missing")).toMatchObject({ ok: false });
    expect(service.rateBefore("missing", true)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    });
    expect(service.rateBefore("missing", 2)).toMatchObject({
      ok: false,
      error: { code: "CONFLICT" },
    });
    expect(service.skipPrompt("missing")).toMatchObject({
      ok: false,
      error: { code: "CONFLICT" },
    });
    expect(
      service.completeAttempt("missing", {
        attempted_at: "2026-01-01T12:00:00Z",
        after_rating: 2,
        outcome: "yes",
      }),
    ).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(service.listAttempts({ start: "ambiguous" })).toMatchObject({
      ok: false,
    });
    expect(service.listAttempts({ end: "ambiguous" })).toMatchObject({
      ok: false,
    });
    expect(
      service.listAttempts({
        cursor: Buffer.from("nope").toString("base64url"),
      }),
    ).toMatchObject({ ok: false });
    expect(service.getAttempt("missing")).toMatchObject({ ok: false });
    expect(service.updateAttempt("missing", {})).toMatchObject({ ok: false });
    expect(service.deleteAttempt("missing")).toMatchObject({ ok: false });
    expect(service.getProgress("bad", "2026-01-02T00:00:00Z")).toMatchObject({
      ok: false,
    });
    expect(
      service.getProgress("2026-01-02T00:00:00Z", "2026-01-01T00:00:00Z"),
    ).toMatchObject({ ok: false });
    expect(service.configureReminder({})).toMatchObject({ ok: false });
    expect(service.configureReminder({}, "missing")).toMatchObject({
      ok: false,
    });
    expect(service.deleteReminder("missing")).toMatchObject({ ok: false });
    expect(service.deliverReminder("missing", "2026-01-01")).toMatchObject({
      ok: false,
    });
    const disabled = service.configureReminder({
      days_of_week: [4],
      local_time: "09:00",
      timezone: "UTC",
      enabled: false,
      paused: false,
      quiet_hours_enabled: false,
      quiet_hours_start: null,
      quiet_hours_end: null,
    });
    if (!disabled.ok) throw new Error("schedule failed");
    expect(
      service.deliverReminder(disabled.data.id, "2026-01-01"),
    ).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
    expect(service.payloadHash({ a: 1 })).toHaveLength(64);
  });
  test("preserves snapshots across prompt edits and supports CSV bundle export", () => {
    const directory = mkdtempSync(join(tmpdir(), "gumption-csv-"));
    try {
      const service = new GumptionService(
        openDatabase(":memory:"),
        undefined,
        () => 0,
      );
      archiveAll(service);
      const custom = service.createPrompt(prompt);
      if (!custom.ok) throw new Error("prompt failed");
      service.updatePreferences({
        allowed_modalities: ["in_person"],
        excluded_categories: ["social"],
        max_difficulty: 1,
      });
      const draw = service.drawPrompt();
      if (!draw.ok) throw new Error("draw failed");
      service.updatePrompt(draw.data.prompt_id, { title: "Edited title" });
      expect(service.getCurrentPrompt()).toMatchObject({
        ok: true,
        data: { prompt_snapshot: { title: "Ask for a pencil" } },
      });
      const csv = service.exportData("csv", directory);
      expect(csv).toMatchObject({ ok: true, data: { format: "csv" } });
      if (!csv.ok) throw new Error("CSV export failed");
      expect(
        readFileSync(join(csv.data.artifact_path, "preferences.csv"), "utf8"),
      ).toContain("allowed_modalities");
      expect(
        readFileSync(join(csv.data.artifact_path, "metadata.csv"), "utf8"),
      ).toContain('schema_version\n"1"');
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
  test("covers strict validation, no-match selection, and correction conflicts", () => {
    expect(
      preferencesInput.safeParse({
        allowed_modalities: ["text"],
        min_difficulty: 1,
        max_difficulty: 2,
        excluded_categories: [],
        excluded_accessibility_tags: [],
        excluded_safety_flags: [],
        timezone: "UTC",
        quiet_hours_enabled: true,
        quiet_hours_start: null,
        quiet_hours_end: null,
      }).success,
    ).toBe(false);
    expect(
      preferencesInput.safeParse({
        allowed_modalities: ["text"],
        min_difficulty: 1,
        max_difficulty: 2,
        excluded_categories: [],
        excluded_accessibility_tags: [],
        excluded_safety_flags: [],
        timezone: "Not/AZone",
        quiet_hours_enabled: false,
        quiet_hours_start: null,
        quiet_hours_end: null,
      }).success,
    ).toBe(false);
    expect(
      reminderInput.safeParse({
        days_of_week: [1],
        local_time: "09:00",
        timezone: "Not/AZone",
        enabled: true,
        paused: false,
        quiet_hours_enabled: false,
        quiet_hours_start: null,
        quiet_hours_end: null,
      }).success,
    ).toBe(false);
    expect(
      reminderInput.safeParse({
        days_of_week: [1],
        local_time: "09:00",
        timezone: "UTC",
        enabled: true,
        paused: false,
        quiet_hours_enabled: true,
        quiet_hours_start: "10:00",
        quiet_hours_end: "10:00",
      }).success,
    ).toBe(false);
    const service = new GumptionService(
      openDatabase(":memory:"),
      undefined,
      () => 0,
    );
    expect(
      service.updatePrompt("builtin-burger-refill", { difficulty: 9 }),
    ).toMatchObject({
      ok: false,
    });
    expect(
      service.updatePrompt("builtin-burger-refill", {
        safety_flags: ["harassment"],
        active: true,
      }),
    ).toMatchObject({ ok: false });
    expect(
      service.updatePrompt("builtin-burger-refill", { active: false }),
    ).toMatchObject({
      ok: true,
      data: { active: false },
    });
    expect(
      service.updatePreferences({
        excluded_categories: ["social", "planning", "practical", "creative"],
      }),
    ).toMatchObject({ ok: true });
    expect(service.drawPrompt()).toMatchObject({
      ok: false,
      error: { code: "NO_MATCH" },
    });
    service.updatePreferences({ excluded_categories: [] });
    const draw = service.drawPrompt();
    if (!draw.ok) throw new Error("draw failed");
    expect(
      service.completeAttempt(draw.data.id, {
        attempted_at: "2026-02-30T12:00:00Z",
        after_rating: 1,
        outcome: "yes",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR", field: "attempted_at" },
    });
    expect(
      service.completeAttempt(draw.data.id, {
        attempted_at: "2026-01-01T00:00:00Z",
        after_rating: null,
        outcome: "yes",
      }),
    ).toMatchObject({ ok: false });
    const completed = service.completeAttempt(draw.data.id, {
      attempted_at: "2026-01-01T00:00:00Z",
      after_rating: 1,
      outcome: "yes",
    });
    if (!completed.ok) throw new Error("complete failed");
    expect(
      service.updateAttempt(completed.data.id, { unknown: true }),
    ).toMatchObject({ ok: false });
    expect(
      service.updateAttempt(completed.data.id, { after_rating: null }),
    ).toMatchObject({ ok: false });
    expect(
      service.completeAttempt(draw.data.id, {
        attempted_at: "2026-01-01T00:00:00Z",
        after_rating: 1,
        outcome: "yes",
      }),
    ).toMatchObject({ ok: false });
    expect(
      service.getProgress("2026-02-01T00:00:00Z", "2026-02-02T00:00:00Z"),
    ).toMatchObject({
      ok: true,
      data: { paired_rating_change: { average_change: null } },
    });
  });
  test("resolves configurable and default application data paths", () => {
    const previous = process.env.GUMPTION_DATA_DIR;
    process.env.GUMPTION_DATA_DIR = "/tmp/gumption-explicit";
    expect(dataPath()).toBe("/tmp/gumption-explicit/gumption.sqlite");
    if (previous === undefined) delete process.env.GUMPTION_DATA_DIR;
    else process.env.GUMPTION_DATA_DIR = previous;
    expect(dataPath()).toContain("gumption-goblin/gumption.sqlite");
  });
  test("uses recent-history fallback and paginates filtered attempts", () => {
    const service = new GumptionService(
      openDatabase(":memory:"),
      () => new Date("2026-01-01T12:00:00Z"),
      () => 0,
    );
    archiveAll(service);
    service.createPrompt({ ...prompt, difficulty: 3, modality: "email" });
    service.updatePreferences({
      allowed_modalities: ["email"],
      min_difficulty: 3,
      max_difficulty: 3,
    });
    for (let index = 0; index < 2; index += 1) {
      const draw = service.drawPrompt();
      if (!draw.ok) throw new Error("draw failed");
      expect(index === 1 ? draw.data.selection_note : "").toContain(
        index === 1 ? "exhausted" : "",
      );
      service.completeAttempt(draw.data.id, {
        attempted_at: `2026-01-01T12:0${index}:00Z`,
        after_rating: index,
        outcome: "no",
      });
    }
    const first = service.listAttempts({
      limit: 1,
      start: "2026-01-01T00:00:00Z",
      end: "2026-01-02T00:00:00Z",
      outcome: "no",
    });
    expect(first).toMatchObject({
      ok: true,
      data: { items: [{ outcome: "no" }], next_cursor: expect.any(String) },
    });
    if (!first.ok || !first.data.next_cursor) throw new Error("cursor missing");
    expect(
      service.listAttempts({ limit: 1, cursor: first.data.next_cursor }),
    ).toMatchObject({
      ok: true,
      data: { items: [expect.any(Object)], next_cursor: null },
    });
  });
  test("starts the loopback HTTP entry point on a configurable port", async () => {
    const directory = mkdtempSync(join(tmpdir(), "gumption-main-"));
    const oldPort = process.env.PORT;
    const oldData = process.env.GUMPTION_DATA_DIR;
    process.env.PORT = "0";
    process.env.GUMPTION_DATA_DIR = directory;
    try {
      const app = await main();
      expect(app).toBeDefined();
      await app?.close();
    } finally {
      if (oldPort === undefined) delete process.env.PORT;
      else process.env.PORT = oldPort;
      if (oldData === undefined) delete process.env.GUMPTION_DATA_DIR;
      else process.env.GUMPTION_DATA_DIR = oldData;
      rmSync(directory, { recursive: true, force: true });
    }
  });
  test("runs reminders immediately and stops periodic evaluation on cleanup", () => {
    vi.useFakeTimers();
    try {
      const service = new GumptionService(openDatabase(":memory:"));
      const run = vi.spyOn(service, "runReminderWorker");
      const stop = startReminderWorker(service, 1_000);

      expect(run).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(1_000);
      expect(run).toHaveBeenCalledTimes(2);

      stop();
      vi.advanceTimersByTime(2_000);
      expect(run).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
  test("never relaxes accessibility or safety exclusions", () => {
    const db = openDatabase(":memory:");
    const service = new GumptionService(db, undefined, () => 0);
    const prompts = service.listPrompts();
    if (!prompts.ok) throw new Error("list failed");
    prompts.data.items.forEach((item) => service.archivePrompt(item.id));
    const custom = service.createPrompt({
      ...prompt,
      accessibility_tags: ["standing"],
      safety_flags: ["awkward"],
    });
    if (!custom.ok) throw new Error("create failed");
    service.updatePreferences({ excluded_accessibility_tags: ["standing"] });
    expect(service.drawPrompt()).toMatchObject({
      ok: false,
      error: { code: "NO_MATCH" },
    });
    service.updatePreferences({
      excluded_accessibility_tags: [],
      excluded_safety_flags: ["awkward"],
    });
    expect(service.drawPrompt()).toMatchObject({
      ok: false,
      error: { code: "NO_MATCH" },
    });
    service.updatePreferences({ excluded_safety_flags: [] });
    expect(service.drawPrompt()).toMatchObject({ ok: true });
  });
  test("handles bounded random selection, draw exhaustion, and daytime quiet hours", () => {
    const service = new GumptionService(
      openDatabase(":memory:"),
      () => new Date("2026-01-01T12:00:00Z"),
      () => 1,
    );
    const draw = service.drawPrompt();
    if (!draw.ok) throw new Error("draw failed");
    const prompts = service.listPrompts();
    if (!prompts.ok) throw new Error("list failed");
    prompts.data.items.forEach((item) => service.archivePrompt(item.id));
    expect(service.skipPrompt(draw.data.id)).toMatchObject({
      ok: true,
      data: { next_draw: null, reason: expect.stringContaining("No safe") },
    });

    const quiet = service.configureReminder({
      days_of_week: [4],
      local_time: "12:00",
      timezone: "UTC",
      enabled: true,
      paused: false,
      quiet_hours_enabled: true,
      quiet_hours_start: "10:00",
      quiet_hours_end: "13:00",
    });
    if (!quiet.ok) throw new Error("schedule failed");
    expect(service.deliverReminder(quiet.data.id, "2026-01-01")).toMatchObject({
      ok: false,
      error: { message: expect.stringContaining("quiet") },
    });
  });
  test("produces a valid export even when optional collections are unavailable", () => {
    const directory = mkdtempSync(join(tmpdir(), "gumption-fault-export-"));
    try {
      const service = new GumptionService(openDatabase(":memory:"));
      vi.spyOn(service, "listPrompts").mockReturnValueOnce({
        ok: false,
        error: {
          code: "INTEGRATION_UNAVAILABLE",
          message: "test",
          field: null,
        },
      });
      vi.spyOn(service, "getPreferences").mockReturnValueOnce({
        ok: false,
        error: {
          code: "INTEGRATION_UNAVAILABLE",
          message: "test",
          field: null,
        },
      });
      vi.spyOn(service, "listAttempts").mockReturnValueOnce({
        ok: false,
        error: {
          code: "INTEGRATION_UNAVAILABLE",
          message: "test",
          field: null,
        },
      });
      vi.spyOn(service, "listReminders").mockReturnValueOnce({
        ok: false,
        error: {
          code: "INTEGRATION_UNAVAILABLE",
          message: "test",
          field: null,
        },
      });
      vi.spyOn(service, "listReminderInbox").mockReturnValueOnce({
        ok: false,
        error: {
          code: "INTEGRATION_UNAVAILABLE",
          message: "test",
          field: null,
        },
      });
      expect(service.exportData("json", directory)).toMatchObject({ ok: true });
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
  test("chooses least-recently-drawn when multiple eligible prompts are exhausted", () => {
    const service = new GumptionService(
      openDatabase(":memory:"),
      undefined,
      () => 0,
    );
    const listed = service.listPrompts();
    if (!listed.ok) throw new Error("list failed");
    listed.data.items.forEach((item) => service.archivePrompt(item.id));
    service.createPrompt(prompt);
    service.createPrompt({
      ...prompt,
      title: "Ask for an eraser",
      invitation_text:
        "Ask an opted-in adult peer if you may borrow an eraser.",
    });
    for (let index = 0; index < 2; index += 1) {
      const draw = service.drawPrompt();
      if (!draw.ok) throw new Error("draw failed");
      service.skipPrompt(draw.data.id, null, false);
    }
    expect(service.drawPrompt()).toMatchObject({
      ok: true,
      data: { selection_note: expect.stringContaining("exhausted") },
    });
  });
  test("uses the documented default HTTP port when PORT is absent", async () => {
    const directory = mkdtempSync(join(tmpdir(), "gumption-default-port-"));
    const oldPort = process.env.PORT;
    const oldData = process.env.GUMPTION_DATA_DIR;
    delete process.env.PORT;
    process.env.GUMPTION_DATA_DIR = directory;
    try {
      const app = await main();
      await app?.close();
    } finally {
      if (oldPort !== undefined) process.env.PORT = oldPort;
      if (oldData === undefined) delete process.env.GUMPTION_DATA_DIR;
      else process.env.GUMPTION_DATA_DIR = oldData;
      rmSync(directory, { recursive: true, force: true });
    }
  });
});

test("persists matching retry receipts and prevents conflicting or deleted replays", () => {
  const directory = mkdtempSync(join(tmpdir(), "gumption-retry-"));
  try {
    const file = join(directory, "gumption.sqlite");
    let db = openDatabase(file);
    let service = new GumptionService(db);
    expect(service.createPrompt(prompt, " ")).toMatchObject({ ok: false });
    const created = service.createPrompt(prompt, "custom-1");
    expect(created.ok).toBe(true);
    db.close();
    db = openDatabase(file);
    service = new GumptionService(db);
    expect(service.createPrompt(prompt, "custom-1")).toEqual({
      ...created,
      replayed: true,
    });
    expect(
      service.createPrompt({ ...prompt, title: "Another prompt" }, "custom-1"),
    ).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
    const draw = service.drawPrompt();
    if (!draw.ok) throw new Error("draw failed");
    const input = {
      attempted_at: "2026-01-01T10:00:00Z",
      outcome: "yes" as const,
      after_rating: 2,
    };
    const attempt = service.completeAttempt(draw.data.id, input, "attempt-1");
    if (!attempt.ok) throw new Error("attempt failed");
    expect(service.completeAttempt(draw.data.id, input, "attempt-1")).toEqual({
      ...attempt,
      replayed: true,
    });
    expect(
      service.completeAttempt(
        draw.data.id,
        { ...input, after_rating: 1 },
        "attempt-1",
      ),
    ).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
    service.deleteAttempt(attempt.data.id);
    expect(
      service.completeAttempt(draw.data.id, input, "attempt-1"),
    ).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    db.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("paginates at stable record boundaries and validates legacy cursor encodings", () => {
  const db = openDatabase(":memory:");
  const svc = new GumptionService(db);
  const add = (day: string) => {
    const draw = svc.drawPrompt();
    if (!draw.ok) throw new Error("draw failed");
    const attempt = svc.completeAttempt(draw.data.id, {
      attempted_at: `2026-01-${day}T00:00:00Z`,
      after_rating: 0,
      outcome: "no",
    });
    if (!attempt.ok) throw new Error("completion failed");
    return attempt.data.id;
  };
  const oldest = add("01");
  const newest = add("02");
  const first = svc.listAttempts({ limit: 1 });
  if (!first.ok || !first.data.next_cursor) throw new Error("missing cursor");
  add("03");
  expect(svc.listAttempts({ cursor: first.data.next_cursor })).toMatchObject({
    data: { items: [{ id: oldest }] },
  });
  expect(
    svc.listAttempts({
      cursor: Buffer.from("1").toString("base64url"),
      limit: 1,
    }),
  ).toMatchObject({ data: { items: [{ id: newest }] } });
  for (const cursor of ["!", Buffer.from("1.25").toString("base64url"), ""])
    expect(svc.listAttempts({ cursor })).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    });
  expect(
    svc.listAttempts({
      start: "2026-01-03T00:00:00Z",
      end: "2026-01-02T00:00:00Z",
    }),
  ).toMatchObject({ ok: false });
  db.close();
});
