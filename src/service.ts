import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type Database from "better-sqlite3";
import {
  failure,
  outcomes,
  preferencesInput,
  prohibitedFlags,
  promptInput,
  rating,
  success,
  type Attempt,
  type Outcome,
  type Preferences,
  type PromptInput,
  type Result,
  type SavedPrompt,
  type Draw,
  type Page,
  type ReminderInvitation,
  type ReminderSchedule,
} from "./domain";
import { z } from "zod";
import { localDate, localParts } from "./calendar";
import { buildDashboard, type Dashboard, type TriedAsk } from "./dashboard";
import { builtInAsks } from "./starter-asks";
import { reminderInput, timestamp } from "./domain";
import {
  buildHistory,
  historyStart,
  type History,
  type PastAsk,
} from "./history";

const defaults: Preferences = {
  allowed_modalities: ["in_person", "phone", "text", "email"],
  min_difficulty: 1,
  max_difficulty: 5,
  excluded_categories: [],
  excluded_accessibility_tags: [],
  excluded_safety_flags: [],
  timezone: "UTC",
  quiet_hours_enabled: false,
  quiet_hours_start: null,
  quiet_hours_end: null,
};
const parse = <T>(value: string): T => JSON.parse(value) as T;
const nowIso = (clock: () => Date) => clock().toISOString();
const inQuietHours = (
  time: string,
  enabled: boolean,
  start: string | null,
  end: string | null,
) => {
  if (!enabled || !start || !end) return false;
  return start < end
    ? time >= start && time < end
    : time >= start || time < end;
};
const occurrenceInstants = (
  date: string,
  time: string,
  timezone: string,
): Date[] => {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const localAsUtc = Date.UTC(year!, month! - 1, day!, hour!, minute!);
  const matches: Date[] = [];
  for (let offset = -14 * 60; offset <= 14 * 60; offset += 30) {
    const instant = new Date(localAsUtc - offset * 60_000);
    const parts = localParts(instant, timezone);
    if (
      `${parts.year}-${parts.month}-${parts.day}` === date &&
      `${parts.hour}:${parts.minute}` === time
    )
      matches.push(instant);
  }
  return [
    ...new Map(
      matches.map((instant) => [instant.toISOString(), instant]),
    ).values(),
  ].sort((a, b) => a.getTime() - b.getTime());
};
const weekdayIndex = (date: string, timezone: string) => {
  const instant = occurrenceInstants(date, "12:00", timezone)[0];
  if (!instant) return -1;
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
    localParts(instant, timezone).weekday,
  );
};

export class GumptionService {
  constructor(
    private readonly db: Database.Database,
    private readonly clock: () => Date = () => new Date(),
    private readonly random: () => number = Math.random,
  ) {
    this.seed();
  }
  private seed(): void {
    this.db
      .transaction(() => {
        const insert = this.db.prepare(
          "INSERT OR IGNORE INTO prompts VALUES (?,?,?,?,?)",
        );
        const now = nowIso(this.clock);
        for (const ask of builtInAsks) {
          const saved: SavedPrompt = {
            ...ask,
            origin: "built_in",
            created_at: now,
            updated_at: now,
          };
          insert.run(saved.id, JSON.stringify(saved), 1, now, now);
        }
        this.db
          .prepare("INSERT OR IGNORE INTO preferences VALUES (1,?,?)")
          .run(JSON.stringify(defaults), now);
        this.refreshBuiltInAsks(now);
      })
      .immediate();
  }
  /**
   * Bring the built-in asks nobody has touched in line with the current set:
   * new wording is copied in, and an ask that left the set is archived. One the
   * person edited, archived or brought back has a newer updated_at and is theirs.
   */
  private refreshBuiltInAsks(now: string): void {
    const current = new Map(builtInAsks.map((ask) => [ask.id, ask]));
    const reword = this.db.prepare("UPDATE prompts SET body=? WHERE id=?");
    const setAside = this.db.prepare(
      "UPDATE draws SET status='skipped',skipped_at=?,skip_reason='ask_retired',updated_at=? WHERE prompt_id=? AND status='active' AND before_rating IS NULL",
    );
    const untouched = this.db
      .prepare(
        "SELECT body FROM prompts WHERE active=1 AND updated_at=created_at",
      )
      .all() as { body: string }[];
    for (const { body } of untouched) {
      const saved = parse<SavedPrompt>(body);
      if (saved.origin !== "built_in") continue;
      const ask = current.get(saved.id);
      if (ask) {
        const latest = JSON.stringify({ ...saved, ...ask });
        if (latest !== body) reword.run(latest, saved.id);
      } else {
        this.archivePrompt(saved.id);
        setAside.run(now, now, saved.id);
      }
    }
  }
  getPreferences(): Result<Preferences> {
    const row = this.db
      .prepare("SELECT body FROM preferences WHERE singleton=1")
      .get() as { body: string };
    return success(parse(row.body));
  }
  updatePreferences(patch: unknown): Result<Preferences> {
    const current = this.getPreferences();
    if (!current.ok) return current;
    const parsed = preferencesInput.safeParse({
      ...current.data,
      ...(patch as object),
    });
    if (!parsed.success)
      return failure(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid preferences",
        String(parsed.error.issues[0]?.path[0] ?? "preferences"),
      );
    const value = parsed.data;
    const transaction = this.db.transaction(() => {
      this.db
        .prepare("UPDATE preferences SET body=?,updated_at=? WHERE singleton=1")
        .run(JSON.stringify(value), nowIso(this.clock));
      const active = this.currentRaw();
      if (active && !this.eligible(active.prompt_snapshot, value))
        this.db
          .prepare(
            "UPDATE draws SET status='skipped',skipped_at=?,skip_reason='preferences_changed',updated_at=? WHERE id=?",
          )
          .run(nowIso(this.clock), nowIso(this.clock), active.id);
    });
    transaction();
    return success(value);
  }
  private withReceipt<T extends { id: string }>(
    operation: string,
    key: string | undefined,
    input: unknown,
    write: () => Result<T>,
    lookup: (id: string) => Result<T>,
  ): Result<T> {
    if (key === undefined) return this.db.transaction(write).immediate();
    if (typeof key !== "string" || !key.trim() || key.length > 128) {
      return failure(
        "VALIDATION_ERROR",
        "Use an idempotency key from 1 to 128 characters",
        "idempotency_key",
      );
    }
    const hash = this.payloadHash(input);
    return this.db
      .transaction((): Result<T> => {
        const receipt = this.db
          .prepare(
            "SELECT hash, record_id FROM idempotency WHERE operation=? AND key=?",
          )
          .get(operation, key) as
          { hash: string; record_id: string } | undefined;
        if (receipt) {
          if (receipt.hash !== hash)
            return failure(
              "CONFLICT",
              "This key was used for a different request",
              "idempotency_key",
            );
          const result = lookup(receipt.record_id);
          return result.ok ? { ...result, replayed: true } : result;
        }
        const result = write();
        if (result.ok)
          this.db
            .prepare(
              "INSERT INTO idempotency (operation,key,hash,record_id) VALUES (?,?,?,?)",
            )
            .run(operation, key, hash, result.data.id);
        return result;
      })
      .immediate();
  }
  createPrompt(input: unknown, key?: string): Result<SavedPrompt> {
    const parsed = promptInput.safeParse(input);
    if (!parsed.success)
      return failure(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid prompt",
      );
    if (
      parsed.data.safety_flags.some((flag) =>
        (prohibitedFlags as readonly string[]).includes(flag),
      ) &&
      parsed.data.active
    )
      return failure(
        "VALIDATION_ERROR",
        "Prompts with prohibited safety flags cannot be active",
        "safety_flags",
      );
    return this.withReceipt(
      "create_prompt",
      key,
      parsed.data,
      () => {
        const now = nowIso(this.clock);
        const value: SavedPrompt = {
          ...parsed.data,
          id: randomUUID(),
          origin: "custom",
          created_at: now,
          updated_at: now,
        };
        this.db
          .prepare("INSERT INTO prompts VALUES (?,?,?,?,?)")
          .run(value.id, JSON.stringify(value), value.active ? 1 : 0, now, now);
        return success(value);
      },
      (id) => {
        const row = this.db
          .prepare("SELECT body FROM prompts WHERE id=?")
          .get(id) as { body: string } | undefined;
        return row
          ? success(parse<SavedPrompt>(row.body))
          : failure("NOT_FOUND", "Prompt not found");
      },
    );
  }
  /** Every prompt, or one page of them when a limit is given. */
  listPrompts(
    options: { limit?: number; cursor?: string } = {},
  ): Result<Page<SavedPrompt>> {
    type Row = { id: string; created_at: string };
    let after: Row | undefined;
    if (options.cursor !== undefined) {
      after = this.db
        .prepare("SELECT id,created_at FROM prompts WHERE id=?")
        .get(Buffer.from(options.cursor, "base64url").toString()) as
        Row | undefined;
      if (!after)
        return failure("VALIDATION_ERROR", "Invalid cursor", "cursor");
    }
    const limit = options.limit ?? Infinity;
    const rows = this.db
      .prepare(
        `SELECT body FROM prompts
        WHERE @id IS NULL OR created_at<@created_at OR (created_at=@created_at AND id>@id)
        ORDER BY created_at DESC,id ASC LIMIT @count`,
      )
      .all({
        id: after?.id ?? null,
        created_at: after?.created_at ?? null,
        count: Number.isFinite(limit) ? limit + 1 : -1,
      }) as { body: string }[];
    const items = rows
      .slice(0, limit)
      .map((row) => parse<SavedPrompt>(row.body));
    const last = items[items.length - 1];
    return success({
      items,
      next_cursor:
        last && rows.length > limit
          ? Buffer.from(last.id).toString("base64url")
          : null,
    });
  }
  updatePrompt(id: string, patch: unknown): Result<SavedPrompt> {
    const row = this.db
      .prepare("SELECT body FROM prompts WHERE id=?")
      .get(id) as { body: string } | undefined;
    if (!row) return failure("NOT_FOUND", "Prompt not found");
    const current = parse<SavedPrompt>(row.body);
    const editable: PromptInput = {
      title: current.title,
      invitation_text: current.invitation_text,
      category: current.category,
      difficulty: current.difficulty,
      modality: current.modality,
      accessibility_tags: current.accessibility_tags,
      accessibility_notes: current.accessibility_notes,
      active: current.active,
      safety_flags: current.safety_flags,
      exclusion_notes: current.exclusion_notes,
    };
    const parsed = promptInput.safeParse({ ...editable, ...(patch as object) });
    if (!parsed.success)
      return failure(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid prompt",
      );
    if (
      parsed.data.active &&
      parsed.data.safety_flags.some((flag) =>
        (prohibitedFlags as readonly string[]).includes(flag),
      )
    )
      return failure(
        "VALIDATION_ERROR",
        "Prompts with prohibited safety flags cannot be active",
        "safety_flags",
      );
    const saved = {
      ...current,
      ...parsed.data,
      updated_at: nowIso(this.clock),
    };
    this.db
      .prepare("UPDATE prompts SET body=?,active=?,updated_at=? WHERE id=?")
      .run(JSON.stringify(saved), saved.active ? 1 : 0, saved.updated_at, id);
    return success(saved);
  }
  archivePrompt(id: string): Result<SavedPrompt> {
    const row = this.db
      .prepare("SELECT body FROM prompts WHERE id=?")
      .get(id) as { body: string } | undefined;
    if (!row) return failure("NOT_FOUND", "Prompt not found");
    const saved = {
      ...parse<SavedPrompt>(row.body),
      active: false,
      updated_at: nowIso(this.clock),
    };
    this.db
      .prepare("UPDATE prompts SET body=?,active=0,updated_at=? WHERE id=?")
      .run(JSON.stringify(saved), saved.updated_at, id);
    return success(saved);
  }
  private currentRaw(): Draw | null {
    const row = this.db
      .prepare("SELECT * FROM draws WHERE status='active'")
      .get() as Record<string, unknown> | undefined;
    return row ? this.rowDraw(row) : null;
  }
  getCurrentPrompt(): Result<Draw> {
    const current = this.currentRaw();
    return current
      ? success(current)
      : failure("NOT_FOUND", "No active challenge. Draw a prompt to begin.");
  }
  private eligible(prompt: SavedPrompt, pref: Preferences): boolean {
    return (
      prompt.active &&
      prompt.difficulty >= pref.min_difficulty &&
      prompt.difficulty <= pref.max_difficulty &&
      (prompt.modality === "any" ||
        pref.allowed_modalities.includes(prompt.modality)) &&
      !pref.excluded_categories.includes(prompt.category) &&
      !prompt.accessibility_tags.some((tag) =>
        pref.excluded_accessibility_tags.includes(tag),
      ) &&
      !prompt.safety_flags.some(
        (flag) =>
          pref.excluded_safety_flags.includes(flag) ||
          (prohibitedFlags as readonly string[]).includes(flag),
      )
    );
  }
  drawPrompt(): Result<Draw & { selection_note: string }> {
    const existing = this.currentRaw();
    if (existing)
      return success({
        ...existing,
        selection_note: "Returned the current active challenge.",
      });
    const pref = this.getPreferences();
    if (!pref.ok) return pref;
    const prompts = (
      this.listPrompts() as {
        ok: true;
        data: { items: SavedPrompt[]; next_cursor: null };
      }
    ).data.items.filter((prompt) => this.eligible(prompt, pref.data));
    if (!prompts.length)
      return failure(
        "NO_MATCH",
        "No safe active prompts match the configured modality, difficulty, category, accessibility, and safety exclusions. Adjust those settings or add a matching prompt.",
      );
    // Half of what fits the filters goes by before an ask can come back.
    const window = Math.max(10, Math.floor(prompts.length / 2));
    const recent = (
      this.db
        .prepare(
          "SELECT prompt_id FROM draws ORDER BY drawn_at DESC,id DESC LIMIT ?",
        )
        .all(window) as { prompt_id: string }[]
    ).map((row) => row.prompt_id);
    const fresh = prompts.filter((prompt) => !recent.includes(prompt.id));
    let chosen: SavedPrompt;
    let note: string;
    if (fresh.length) {
      chosen = fresh[Math.floor(this.random() * fresh.length)] ?? fresh[0]!;
      note =
        "Selected uniformly from eligible prompts that weren't drawn recently.";
    } else {
      chosen = prompts.sort(
        (a, b) =>
          recent.indexOf(b.id) - recent.indexOf(a.id) ||
          a.id.localeCompare(b.id),
      )[0]!;
      note =
        "The eligible library is exhausted, so the least recently drawn eligible prompt was selected.";
    }
    const now = nowIso(this.clock);
    const draw: Draw = {
      id: randomUUID(),
      prompt_id: chosen.id,
      prompt_snapshot: chosen,
      drawn_at: now,
      status: "active",
      before_rating: null,
      skipped_at: null,
      skip_reason: null,
      created_at: now,
      updated_at: now,
    };
    try {
      this.db
        .prepare("INSERT INTO draws VALUES (?,?,?,?,?,?,?,?,?,?)")
        .run(
          draw.id,
          draw.prompt_id,
          JSON.stringify(chosen),
          now,
          "active",
          null,
          null,
          null,
          now,
          now,
        );
    } catch {
      const concurrent = this.currentRaw();
      if (concurrent)
        return success({
          ...concurrent,
          selection_note: "Returned the active challenge created concurrently.",
        });
      throw new Error("Unable to create draw");
    }
    return success({ ...draw, selection_note: note });
  }
  rateBefore(drawId: string, value: unknown): Result<Draw> {
    const parsed = rating.safeParse(value);
    if (!parsed.success)
      return failure(
        "VALIDATION_ERROR",
        "Nervousness must be an integer from 0 through 4",
        "before_rating",
      );
    const changed = this.db
      .prepare(
        "UPDATE draws SET before_rating=?,updated_at=? WHERE id=? AND status='active'",
      )
      .run(parsed.data, nowIso(this.clock), drawId);
    if (!changed.changes)
      return failure("CONFLICT", "Only the active draw can be rated");
    return this.getDraw(drawId);
  }
  skipPrompt(
    drawId: string,
    reason: string | null = null,
    drawNext = true,
  ): Result<{
    skipped_draw: Draw;
    next_draw: Draw | null;
    reason: string | null;
  }> {
    const now = nowIso(this.clock);
    const changed = this.db
      .prepare(
        "UPDATE draws SET status='skipped',skipped_at=?,skip_reason=?,updated_at=? WHERE id=? AND status='active'",
      )
      .run(now, reason, now, drawId);
    if (!changed.changes)
      return failure("CONFLICT", "Only the active draw can be skipped");
    const skipped = this.getDraw(drawId);
    if (!skipped.ok) return skipped;
    if (!drawNext)
      return success({
        skipped_draw: skipped.data,
        next_draw: null,
        reason: null,
      });
    const next = this.drawPrompt();
    return success({
      skipped_draw: skipped.data,
      next_draw: next.ok ? next.data : null,
      reason: next.ok ? null : next.error.message,
    });
  }
  completeAttempt(
    drawId: string,
    input: {
      attempted_at: string;
      after_rating: unknown;
      outcome: Outcome;
      note?: string | null;
    },
    key?: string,
  ): Result<Attempt> {
    const attemptedAt = timestamp.safeParse(input.attempted_at);
    if (!attemptedAt.success)
      return failure(
        "VALIDATION_ERROR",
        "attempted_at must be a valid ISO 8601 timestamp with a UTC offset",
        "attempted_at",
      );
    const after =
      input.outcome === "not_attempted" && input.after_rating === null
        ? { success: true, data: null }
        : rating.safeParse(input.after_rating);
    if (!after.success)
      return failure(
        "VALIDATION_ERROR",
        "After rating is required and must be an integer from 0 through 4",
        "after_rating",
      );
    return this.withReceipt(
      "complete_attempt",
      key,
      [
        drawId,
        new Date(attemptedAt.data).toISOString(),
        after.data,
        input.outcome,
        input.note ?? null,
      ],
      () => {
        const draw = this.getDraw(drawId);
        if (!draw.ok) return draw;
        if (draw.data.status !== "active")
          return failure("CONFLICT", "This draw is no longer active");
        const now = nowIso(this.clock);
        const attempt: Attempt = {
          id: randomUUID(),
          draw_id: drawId,
          prompt_snapshot: draw.data.prompt_snapshot,
          attempted_at: new Date(attemptedAt.data).toISOString(),
          before_rating: draw.data.before_rating,
          after_rating: after.data,
          outcome: input.outcome,
          note: input.note ?? null,
          created_at: now,
          updated_at: now,
        };
        try {
          this.db.transaction(() => {
            this.db
              .prepare("INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?,?,?)")
              .run(
                attempt.id,
                attempt.draw_id,
                JSON.stringify(attempt.prompt_snapshot),
                attempt.attempted_at,
                attempt.before_rating,
                attempt.after_rating,
                attempt.outcome,
                attempt.note,
                now,
                now,
              );
            this.db
              .prepare(
                "UPDATE draws SET status='completed',updated_at=? WHERE id=? AND status='active'",
              )
              .run(now, drawId);
          })();
        } catch {
          return failure("CONFLICT", "An attempt already exists for this draw");
        }
        return success(attempt);
      },
      (id) => this.getAttempt(id),
    );
  }
  getDraw(id: string): Result<Draw> {
    const row = this.db.prepare("SELECT * FROM draws WHERE id=?").get(id) as
      Record<string, unknown> | undefined;
    return row
      ? success(this.rowDraw(row))
      : failure("NOT_FOUND", "Draw not found");
  }
  private rowDraw(row: Record<string, unknown>): Draw {
    return {
      id: row.id as string,
      prompt_id: row.prompt_id as string,
      prompt_snapshot: parse(row.snapshot as string),
      drawn_at: row.drawn_at as string,
      status: row.status as Draw["status"],
      before_rating: row.before_rating as number | null,
      skipped_at: row.skipped_at as string | null,
      skip_reason: row.skip_reason as string | null,
      created_at: row.created_at as string,
      updated_at: row.updated_at as string,
    };
  }
  private rowAttempt(row: Record<string, unknown>): Attempt {
    return {
      id: row.id as string,
      draw_id: row.draw_id as string,
      prompt_snapshot: parse(row.snapshot as string),
      attempted_at: row.attempted_at as string,
      before_rating: row.before_rating as number | null,
      after_rating: row.after_rating as number | null,
      outcome: row.outcome as Outcome,
      note: row.note as string | null,
      created_at: row.created_at as string,
      updated_at: row.updated_at as string,
    };
  }
  listAttempts(
    options: {
      limit?: number;
      cursor?: string;
      start?: string;
      end?: string;
      outcome?: Outcome;
    } = {},
  ): Result<Page<Attempt>> {
    const limit = Math.min(Math.max(options.limit ?? 50, 1), 100);
    if (
      (options.start && !timestamp.safeParse(options.start).success) ||
      (options.end && !timestamp.safeParse(options.end).success)
    ) {
      return failure(
        "VALIDATION_ERROR",
        "Time filters must include an explicit offset",
      );
    }
    const start = options.start ? new Date(options.start).toISOString() : null;
    const end = options.end ? new Date(options.end).toISOString() : null;
    if (start && end && start >= end)
      return failure("VALIDATION_ERROR", "Start must precede end", "end");
    const cursor = options.cursor;
    let offset = 0;
    let lastTime: string | null = null;
    let lastId: string | null = null;
    if (cursor !== undefined) {
      const decoded = Buffer.from(cursor, "base64url").toString();
      if (!decoded || Buffer.from(decoded).toString("base64url") !== cursor)
        return failure("VALIDATION_ERROR", "Invalid cursor", "cursor");
      if (/^\d+$/.test(decoded) && Number.isSafeInteger(Number(decoded))) {
        offset = Number(decoded); // Accept previously issued offset cursors.
      } else {
        const parts = decoded.split("|");
        if (
          parts.length !== 2 ||
          !timestamp.safeParse(parts[0]).success ||
          !z.uuid().safeParse(parts[1]).success
        )
          return failure("VALIDATION_ERROR", "Invalid cursor", "cursor");
        [lastTime, lastId] = parts;
      }
    }
    const rows = this.db
      .prepare(
        `SELECT * FROM attempts WHERE
        (@start IS NULL OR attempted_at >= @start) AND (@end IS NULL OR attempted_at < @end)
        AND (@outcome IS NULL OR outcome=@outcome)
        AND (@lastTime IS NULL OR attempted_at < @lastTime OR (attempted_at=@lastTime AND id>@lastId))
        ORDER BY attempted_at DESC, id ASC LIMIT @count OFFSET @offset`,
      )
      .all({
        start,
        end,
        outcome: options.outcome ?? null,
        lastTime,
        lastId,
        offset,
        count: limit + 1,
      }) as Record<string, unknown>[];
    const items = rows.slice(0, limit).map((row) => this.rowAttempt(row));
    const last = items[items.length - 1];
    return success({
      items,
      next_cursor:
        rows.length > limit
          ? Buffer.from(last.attempted_at + "|" + last.id).toString("base64url")
          : null,
    });
  }
  getAttempt(id: string): Result<Attempt> {
    const row = this.db.prepare("SELECT * FROM attempts WHERE id=?").get(id) as
      Record<string, unknown> | undefined;
    return row
      ? success(this.rowAttempt(row))
      : failure("NOT_FOUND", "Attempt not found");
  }
  deleteAttempt(id: string): Result<{ id: string; deleted: true }> {
    const changed = this.db.prepare("DELETE FROM attempts WHERE id=?").run(id);
    return changed.changes
      ? success({ id, deleted: true })
      : failure("NOT_FOUND", "Attempt not found");
  }
  updateAttempt(id: string, patch: unknown): Result<Attempt> {
    const current = this.getAttempt(id);
    if (!current.ok) return current;
    const schema = z
      .object({
        attempted_at: timestamp.optional(),
        before_rating: rating.nullable().optional(),
        after_rating: rating.nullable().optional(),
        outcome: z.enum(outcomes).optional(),
        note: z.string().max(2000).nullable().optional(),
      })
      .strict();
    const parsedPatch = schema.safeParse(patch);
    if (!parsedPatch.success)
      return failure(
        "VALIDATION_ERROR",
        parsedPatch.error.issues[0]?.message ?? "Invalid attempt patch",
      );
    const saved = {
      ...current.data,
      ...parsedPatch.data,
      attempted_at: parsedPatch.data.attempted_at
        ? new Date(parsedPatch.data.attempted_at).toISOString()
        : current.data.attempted_at,
      updated_at: nowIso(this.clock),
    };
    if (saved.outcome !== "not_attempted" && saved.after_rating === null)
      return failure(
        "VALIDATION_ERROR",
        "After rating is required for attempted outcomes",
        "after_rating",
      );
    this.db
      .prepare(
        "UPDATE attempts SET attempted_at=?,before_rating=?,after_rating=?,outcome=?,note=?,updated_at=? WHERE id=?",
      )
      .run(
        saved.attempted_at,
        saved.before_rating,
        saved.after_rating,
        saved.outcome,
        saved.note,
        saved.updated_at,
        id,
      );
    return success(saved);
  }
  getProgress(start: string, end: string): Result<Record<string, unknown>> {
    if (
      !timestamp.safeParse(start).success ||
      !timestamp.safeParse(end).success ||
      new Date(start) >= new Date(end)
    ) {
      return failure(
        "VALIDATION_ERROR",
        "Progress requires a valid inclusive start before exclusive end",
      );
    }
    const draws = this.db
      .prepare("SELECT status FROM draws WHERE drawn_at>=? AND drawn_at<?")
      .all(new Date(start).toISOString(), new Date(end).toISOString()) as {
      status: Draw["status"];
    }[];
    const attempts = this.db
      .prepare(
        "SELECT * FROM attempts WHERE attempted_at>=? AND attempted_at<?",
      )
      .all(
        new Date(start).toISOString(),
        new Date(end).toISOString(),
      ) as Record<string, unknown>[];
    const values = attempts.map((row) => this.rowAttempt(row));
    const paired = values.filter(
      (item) =>
        item.outcome !== "not_attempted" &&
        item.before_rating !== null &&
        item.after_rating !== null,
    );
    return success({
      draws: draws.length,
      skipped: draws.filter((draw) => draw.status === "skipped").length,
      attempted: values.filter((item) => item.outcome !== "not_attempted")
        .length,
      not_attempted: values.filter((item) => item.outcome === "not_attempted")
        .length,
      outcomes: Object.fromEntries(
        outcomes.map((outcome) => [
          outcome,
          values.filter((item) => item.outcome === outcome).length,
        ]),
      ),
      paired_rating_change: {
        sample_size: paired.length,
        missing_rating_count:
          values.filter((item) => item.outcome !== "not_attempted").length -
          paired.length,
        average_change: paired.length
          ? paired.reduce(
              (sum, item) => sum + item.after_rating! - item.before_rating!,
              0,
            ) / paired.length
          : null,
      },
    });
  }
  /** Everything the dashboard draws. Notes and ratings are never read. */
  getDashboard(timezone?: string): Result<Dashboard> {
    const preferences = this.getPreferences();
    if (!preferences.ok) return preferences;
    const tried = this.db
      .prepare(
        `SELECT json_extract(snapshot,'$.title') AS title, attempted_at, outcome,
        json_extract(snapshot,'$.difficulty') AS difficulty
        FROM attempts WHERE outcome<>'not_attempted'
        ORDER BY attempted_at DESC, id ASC`,
      )
      .all() as TriedAsk[];
    return success(
      buildDashboard({
        tried,
        nextAsk: this.currentRaw()?.prompt_snapshot.invitation_text ?? null,
        timezone: timezone ?? preferences.data.timezone,
        now: this.clock(),
      }),
    );
  }
  /** The past year of asks. Notes and outcomes are never read out. */
  getHistory(): History {
    const now = this.clock();
    const asks = this.db
      .prepare(
        `SELECT json_extract(snapshot,'$.title') AS title, attempted_at AS at,
        json_extract(snapshot,'$.difficulty') AS level,
        before_rating AS before, after_rating AS after
        FROM attempts WHERE outcome<>'not_attempted'
        AND attempted_at>=? AND attempted_at<=?
        ORDER BY attempted_at DESC, id ASC`,
      )
      .all(historyStart(now), now.toISOString()) as PastAsk[];
    return buildHistory(asks);
  }
  configureReminder(input: unknown, id?: string): Result<ReminderSchedule> {
    const current = id ? this.getReminder(id) : null;
    if (id && current && !current.ok) return current;
    const editable = current?.ok
      ? {
          days_of_week: current.data.days_of_week,
          local_time: current.data.local_time,
          timezone: current.data.timezone,
          enabled: current.data.enabled,
          paused: current.data.paused,
          quiet_hours_enabled: current.data.quiet_hours_enabled,
          quiet_hours_start: current.data.quiet_hours_start,
          quiet_hours_end: current.data.quiet_hours_end,
        }
      : {};
    const parsed = reminderInput.safeParse({
      ...editable,
      ...(input as object),
    });
    if (!parsed.success)
      return failure(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid reminder",
      );
    const now = nowIso(this.clock);
    const saved: ReminderSchedule = {
      ...parsed.data,
      id: id ?? randomUUID(),
      created_at: current?.ok ? current.data.created_at : now,
      updated_at: now,
    };
    this.db
      .prepare(
        "INSERT INTO reminder_schedules VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body,enabled=excluded.enabled,updated_at=excluded.updated_at",
      )
      .run(
        saved.id,
        JSON.stringify(saved),
        saved.enabled ? 1 : 0,
        saved.created_at,
        saved.updated_at,
      );
    this.db.prepare("INSERT OR IGNORE INTO worker_state VALUES (1,?)").run(now);
    return success(saved);
  }
  private getReminder(id: string): Result<ReminderSchedule> {
    const row = this.db
      .prepare("SELECT body FROM reminder_schedules WHERE id=?")
      .get(id) as { body: string } | undefined;
    return row
      ? success(parse(row.body))
      : failure("NOT_FOUND", "Reminder schedule not found");
  }
  listReminders(): Result<Page<ReminderSchedule>> {
    const rows = this.db
      .prepare(
        "SELECT body FROM reminder_schedules ORDER BY created_at DESC,id ASC",
      )
      .all() as { body: string }[];
    return success({
      items: rows.map((row) => parse(row.body)),
      next_cursor: null,
    });
  }
  deleteReminder(id: string): Result<{ id: string; deleted: true }> {
    const changed = this.db
      .prepare("DELETE FROM reminder_schedules WHERE id=?")
      .run(id);
    return changed.changes
      ? success({ id, deleted: true })
      : failure("NOT_FOUND", "Reminder schedule not found");
  }
  listReminderInbox(): Result<Page<ReminderInvitation>> {
    const rows = this.db
      .prepare(
        "SELECT body FROM reminder_inbox ORDER BY delivered_at DESC,id ASC",
      )
      .all() as { body: string }[];
    return success({
      items: rows.map((row) => parse(row.body)),
      next_cursor: null,
    });
  }
  deliverReminder(
    scheduleId: string,
    localDate: string,
  ): Result<ReminderInvitation> {
    const schedule = this.getReminder(scheduleId);
    if (!schedule.ok) return schedule;
    if (!schedule.data.enabled || schedule.data.paused)
      return failure("CONFLICT", "Reminder is disabled or paused");
    if (
      weekdayIndex(localDate, schedule.data.timezone) < 0 ||
      !schedule.data.days_of_week.includes(
        weekdayIndex(localDate, schedule.data.timezone),
      )
    )
      return failure("CONFLICT", "The date is not scheduled for this reminder");
    const instants = occurrenceInstants(
      localDate,
      schedule.data.local_time,
      schedule.data.timezone,
    );
    if (instants.length === 0)
      return failure(
        "CONFLICT",
        "The scheduled local time does not exist due to daylight saving time",
      );
    if (
      inQuietHours(
        schedule.data.local_time,
        schedule.data.quiet_hours_enabled,
        schedule.data.quiet_hours_start,
        schedule.data.quiet_hours_end,
      )
    )
      return failure(
        "CONFLICT",
        "The scheduled occurrence is inside quiet hours",
      );
    const current = localParts(this.clock(), schedule.data.timezone);
    if (
      inQuietHours(
        `${current.hour}:${current.minute}`,
        schedule.data.quiet_hours_enabled,
        schedule.data.quiet_hours_start,
        schedule.data.quiet_hours_end,
      )
    )
      return failure("CONFLICT", "Delivery is currently inside quiet hours");
    const preferences = this.getPreferences();
    if (!preferences.ok) return preferences;
    const occurrence = localParts(instants[0]!, preferences.data.timezone);
    const globalCurrent = localParts(this.clock(), preferences.data.timezone);
    if (
      inQuietHours(
        `${occurrence.hour}:${occurrence.minute}`,
        preferences.data.quiet_hours_enabled,
        preferences.data.quiet_hours_start,
        preferences.data.quiet_hours_end,
      ) ||
      inQuietHours(
        `${globalCurrent.hour}:${globalCurrent.minute}`,
        preferences.data.quiet_hours_enabled,
        preferences.data.quiet_hours_start,
        preferences.data.quiet_hours_end,
      )
    )
      return failure("CONFLICT", "Delivery is inside global quiet hours");
    const key = `${scheduleId}:${localDate}:${schedule.data.local_time}`;
    const existing = this.db
      .prepare("SELECT body FROM reminder_inbox WHERE occurrence_key=?")
      .get(key) as { body: string } | undefined;
    if (existing) return success(parse(existing.body));
    const draw = this.drawPrompt();
    const now = nowIso(this.clock);
    const invitation: ReminderInvitation = {
      id: randomUUID(),
      schedule_id: scheduleId,
      occurrence_key: key,
      draw_id: draw.ok ? draw.data.id : null,
      message: draw.ok
        ? "A respectful-request practice is ready. Accept no immediately and graciously."
        : draw.error.message,
      delivered_at: now,
      created_at: now,
    };
    const inserted = this.db
      .prepare("INSERT OR IGNORE INTO reminder_inbox VALUES (?,?,?,?,?,?,?)")
      .run(
        invitation.id,
        scheduleId,
        key,
        invitation.draw_id,
        JSON.stringify(invitation),
        now,
        now,
      );
    if (!inserted.changes) {
      const concurrent = this.db
        .prepare("SELECT body FROM reminder_inbox WHERE occurrence_key=?")
        .get(key) as { body: string } | undefined;
      if (concurrent) return success(parse(concurrent.body));
      throw new Error("Unable to create reminder invitation");
    }
    return success(invitation);
  }
  runReminderWorker(): Result<{
    invitations: ReminderInvitation[];
    evaluated_at: string;
  }> {
    const now = this.clock();
    const state = this.db
      .prepare("SELECT last_evaluated_at FROM worker_state WHERE singleton=1")
      .get() as { last_evaluated_at: string } | undefined;
    const floor = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const previous = state ? new Date(state.last_evaluated_at) : now;
    const from = previous > floor ? previous : floor;
    const schedules = this.listReminders();
    if (!schedules.ok) return schedules;
    const invitations: ReminderInvitation[] = [];
    for (const schedule of schedules.data.items.filter(
      (item) => item.enabled && !item.paused,
    )) {
      const dates = new Set<string>();
      for (
        let value = from.getTime() - 24 * 60 * 60 * 1000;
        value <= now.getTime() + 24 * 60 * 60 * 1000;
        value += 24 * 60 * 60 * 1000
      )
        dates.add(localDate(new Date(value), schedule.timezone));
      const eligible = [...dates]
        .flatMap((date) =>
          occurrenceInstants(date, schedule.local_time, schedule.timezone)
            .slice(0, 1)
            .map((instant) => ({ date, instant })),
        )
        .filter(
          ({ date, instant }) =>
            schedule.days_of_week.includes(
              weekdayIndex(date, schedule.timezone),
            ) &&
            instant > from &&
            instant <= now &&
            instant >= new Date(schedule.created_at),
        )
        .sort((a, b) => b.instant.getTime() - a.instant.getTime());
      const newest = eligible[0];
      if (newest) {
        const delivered = this.deliverReminder(schedule.id, newest.date);
        if (delivered.ok) invitations.push(delivered.data);
      }
    }
    this.db
      .prepare(
        "INSERT INTO worker_state VALUES (1,?) ON CONFLICT(singleton) DO UPDATE SET last_evaluated_at=excluded.last_evaluated_at",
      )
      .run(now.toISOString());
    return success({ invitations, evaluated_at: now.toISOString() });
  }
  exportSnapshot() {
    return {
      schema_version: 1,
      prompts: this.listPrompts().ok
        ? (this.listPrompts() as { ok: true; data: Page<SavedPrompt> }).data
            .items
        : [],
      preferences: this.getPreferences().ok
        ? (this.getPreferences() as { ok: true; data: Preferences }).data
        : null,
      draws: (
        this.db
          .prepare("SELECT * FROM draws ORDER BY drawn_at,id")
          .all() as Record<string, unknown>[]
      ).map((row) => this.rowDraw(row)),
      attempts: (
        this.db
          .prepare("SELECT * FROM attempts ORDER BY attempted_at DESC,id ASC")
          .all() as Record<string, unknown>[]
      ).map((row) => this.rowAttempt(row)),
      reminders: this.listReminders().ok
        ? (this.listReminders() as { ok: true; data: Page<ReminderSchedule> })
            .data.items
        : [],
      reminder_inbox: this.listReminderInbox().ok
        ? (
            this.listReminderInbox() as {
              ok: true;
              data: Page<ReminderInvitation>;
            }
          ).data.items
        : [],
    };
  }
  exportData(
    format: "json" | "csv",
    directory: string,
  ): Result<{ format: string; artifact_path: string }> {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    const payload = this.exportSnapshot();
    if (format === "json") {
      const path = join(directory, "gumption-export.json");
      writeFileSync(path, `${JSON.stringify(payload, null, 2)}\n`, {
        mode: 0o600,
      });
      return success({ format, artifact_path: path });
    }
    const path = join(directory, "gumption-export-csv");
    mkdirSync(path, { recursive: true, mode: 0o700 });
    const { schema_version, preferences, ...collections } = payload;
    const tables = {
      ...collections,
      metadata: [{ schema_version }],
      preferences: preferences ? [preferences] : [],
    };
    for (const [name, records] of Object.entries(tables)) {
      const rows = records as unknown as Record<string, unknown>[];
      const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];
      const escape = (value: unknown) =>
        `"${String(typeof value === "object" ? JSON.stringify(value) : (value ?? "")).replace(/"/g, '""')}"`;
      writeFileSync(
        join(path, `${name}.csv`),
        `${headers.join(",")}\n${rows.map((row) => headers.map((header) => escape(row[header])).join(",")).join("\n")}\n`,
        { mode: 0o600 },
      );
    }
    return success({ format, artifact_path: path });
  }
  deleteAllData(
    confirmation: string,
  ): Result<{ deleted: true; deleted_at: string }> {
    if (confirmation !== "DELETE_ALL_USER_DATA")
      return failure(
        "VALIDATION_ERROR",
        "Type DELETE_ALL_USER_DATA after distinct confirmation",
        "confirmation",
      );
    const deletedAt = nowIso(this.clock);
    this.db.transaction(() => {
      for (const table of [
        "reminder_inbox",
        "reminder_schedules",
        "attempts",
        "draws",
        "idempotency",
        "worker_state",
        "preferences",
        "prompts",
      ])
        this.db.prepare(`DELETE FROM ${table}`).run();
      this.seed();
    })();
    return success({ deleted: true, deleted_at: deletedAt });
  }
  payloadHash(value: unknown): string {
    return createHash("sha256").update(JSON.stringify(value)).digest("hex");
  }
}
