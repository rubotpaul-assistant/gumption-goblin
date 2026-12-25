import { z } from "zod";

export const modalities = ["in_person", "phone", "text", "email"] as const;
export const outcomes = [
  "yes",
  "no",
  "partial",
  "no_response",
  "not_attempted",
] as const;
export const prohibitedFlags = [
  "deception",
  "harassment",
  "trespassing",
  "physical_risk",
  "sexual",
  "minors",
  "power_imbalance",
  "worker_pressure",
] as const;
export const askLevels = ["easy", "medium", "hard"] as const;
export type AskLevel = (typeof askLevels)[number];
/** How exposed an ask feels, in three steps of its 1 to 5 difficulty. */
export const askLevel = (difficulty: number): AskLevel => {
  if (difficulty < 3) return "easy";
  return difficulty === 3 ? "medium" : "hard";
};
export const timestamp = z.string().datetime({
  offset: true,
  message: "Timestamp must be ISO 8601 with an explicit offset",
});
export const rating = z.number().int().min(0).max(4);
const nullableText = (max: number) => z.string().trim().max(max).nullable();
export const ianaTimezone = z
  .string()
  .trim()
  .min(1)
  .superRefine((value, context) => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: value }).format();
    } catch {
      context.addIssue({
        code: "custom",
        message: "Timezone must be a valid IANA timezone",
      });
    }
  });

export const promptInput = z
  .object({
    title: z.string().trim().min(1).max(120),
    invitation_text: z.string().trim().min(1).max(500),
    category: z.string().trim().min(1).max(80),
    difficulty: z.number().int().min(1).max(5),
    modality: z.enum([...modalities, "any"]),
    accessibility_tags: z.array(z.string().trim().min(1).max(80)),
    accessibility_notes: nullableText(500),
    active: z.boolean(),
    safety_flags: z.array(z.string().trim().min(1).max(80)),
    exclusion_notes: nullableText(500),
  })
  .strict();

export const preferencesInput = z
  .object({
    allowed_modalities: z.array(z.enum(modalities)).min(1),
    min_difficulty: z.number().int().min(1).max(5),
    max_difficulty: z.number().int().min(1).max(5),
    excluded_categories: z.array(z.string().trim().min(1)),
    excluded_accessibility_tags: z.array(z.string().trim().min(1)),
    excluded_safety_flags: z.array(z.string().trim().min(1)),
    timezone: ianaTimezone,
    quiet_hours_enabled: z.boolean(),
    quiet_hours_start: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .nullable(),
    quiet_hours_end: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .nullable(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.min_difficulty > value.max_difficulty) {
      context.addIssue({
        code: "custom",
        message: "Minimum difficulty must not exceed maximum",
        path: ["min_difficulty"],
      });
    }
    if (
      value.quiet_hours_enabled &&
      (!value.quiet_hours_start ||
        !value.quiet_hours_end ||
        value.quiet_hours_start === value.quiet_hours_end)
    ) {
      context.addIssue({
        code: "custom",
        message: "Quiet hours require distinct start and end times",
        path: ["quiet_hours_start"],
      });
    }
  });

export const reminderInput = z
  .object({
    days_of_week: z.array(z.number().int().min(0).max(6)).min(1),
    local_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    timezone: ianaTimezone,
    enabled: z.boolean(),
    paused: z.boolean(),
    quiet_hours_enabled: z.boolean(),
    quiet_hours_start: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .nullable(),
    quiet_hours_end: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .nullable(),
  })
  .strict()
  .superRefine((value, context) => {
    if (
      value.quiet_hours_enabled &&
      (!value.quiet_hours_start ||
        !value.quiet_hours_end ||
        value.quiet_hours_start === value.quiet_hours_end)
    ) {
      context.addIssue({
        code: "custom",
        message: "Quiet hours require distinct times",
      });
    }
  });

export type PromptInput = z.infer<typeof promptInput>;
export type Preferences = z.infer<typeof preferencesInput>;
export type ReminderInput = z.infer<typeof reminderInput>;
export type Outcome = (typeof outcomes)[number];
export interface SavedPrompt extends PromptInput {
  id: string;
  origin: "built_in" | "custom";
  created_at: string;
  updated_at: string;
}
export interface Draw {
  id: string;
  prompt_id: string;
  prompt_snapshot: SavedPrompt;
  drawn_at: string;
  status: "active" | "skipped" | "completed";
  before_rating: number | null;
  skipped_at: string | null;
  skip_reason: string | null;
  created_at: string;
  updated_at: string;
}
export interface Attempt {
  id: string;
  draw_id: string;
  prompt_snapshot: SavedPrompt;
  attempted_at: string;
  before_rating: number | null;
  after_rating: number | null;
  outcome: Outcome;
  note: string | null;
  created_at: string;
  updated_at: string;
}
export interface ReminderSchedule extends ReminderInput {
  id: string;
  created_at: string;
  updated_at: string;
}
export interface ReminderInvitation {
  id: string;
  schedule_id: string;
  occurrence_key: string;
  draw_id: string | null;
  message: string;
  delivered_at: string;
  created_at: string;
}
export interface Page<T> {
  items: T[];
  next_cursor: string | null;
}
export type ErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "NO_MATCH"
  | "INTEGRATION_UNAVAILABLE"
  | "UNAUTHORIZED";
export type Result<T> =
  | { ok: true; data: T; replayed?: true }
  | {
      ok: false;
      error: { code: ErrorCode; message: string; field: string | null };
    };
export const success = <T>(data: T): Result<T> => ({ ok: true, data });
export const failure = (
  code: ErrorCode,
  message: string,
  field: string | null = null,
): Result<never> => ({ ok: false, error: { code, message, field } });
