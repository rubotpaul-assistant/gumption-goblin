import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  dashboardDescription,
  dashboardPage,
  dashboardPageType,
  dashboardPageUri,
  dashboardSummary,
} from "./dashboard";
import { ianaTimezone } from "./domain";
import { historyDescription, historySummary } from "./history";
import { identity, instructions } from "./identity";
import type { GumptionService } from "./service";

const response = (value: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(value) }],
  structuredContent: value as Record<string, unknown>,
  isError:
    typeof value === "object" &&
    value !== null &&
    "ok" in value &&
    value.ok === false,
});
const read = { readOnlyHint: true, destructiveHint: false };
const write = { readOnlyHint: false, destructiveHint: false };
const destructive = { readOnlyHint: false, destructiveHint: true };
const patch = z.record(z.string(), z.unknown());
const outcome = z.enum([
  "yes",
  "no",
  "partial",
  "no_response",
  "not_attempted",
]);

export function createMcpServer(
  service: GumptionService,
  hosted = false,
): McpServer {
  const server = new McpServer(
    { name: "gumption-goblin", version: "0.1.0", ...identity },
    { instructions },
  );
  const tool = (
    name: string,
    title: string,
    description: string,
    inputSchema: Record<string, z.ZodType>,
    annotations: typeof write,
    handler: (input: Record<string, unknown>) => unknown,
  ) =>
    server.registerTool(
      name,
      { title, description, inputSchema, annotations },
      async (input) => response(handler(input)),
    );
  tool(
    "gumption_draw_prompt",
    "Draw a prompt",
    "Draw or return the current safe challenge.",
    {},
    write,
    () => service.drawPrompt(),
  );
  tool(
    "gumption_get_current_prompt",
    "See the current prompt",
    "Get the active challenge.",
    {},
    read,
    () => service.getCurrentPrompt(),
  );
  tool(
    "gumption_skip_prompt",
    "Skip this prompt",
    "Skip an active challenge and optionally draw another.",
    {
      draw_id: z.string(),
      reason: z.string().max(500).nullable().optional(),
      draw_next: z.boolean().default(true),
    },
    write,
    (i) =>
      service.skipPrompt(
        i.draw_id as string,
        i.reason as string | null,
        i.draw_next as boolean,
      ),
  );
  tool(
    "gumption_rate_before",
    "Rate nervousness beforehand",
    "Record before nervousness from zero through four.",
    { draw_id: z.string(), rating: z.number() },
    write,
    (i) => service.rateBefore(i.draw_id as string, i.rating),
  );
  tool(
    "gumption_complete_attempt",
    "Record an attempt",
    "Atomically complete a draw and save one attempt.",
    {
      draw_id: z.string(),
      attempted_at: z.string(),
      after_rating: z.number().nullable(),
      outcome,
      note: z.string().max(2000).nullable().optional(),
      idempotency_key: z.string().min(1).max(128).optional(),
    },
    write,
    (i) =>
      service.completeAttempt(
        i.draw_id as string,
        {
          attempted_at: i.attempted_at as string,
          after_rating: i.after_rating,
          outcome: i.outcome as never,
          note: i.note as string | null,
        },
        i.idempotency_key as string | undefined,
      ),
  );
  tool(
    "gumption_get_attempt",
    "Open an attempt",
    "Get one attempt by stable ID.",
    { id: z.string() },
    read,
    (i) => service.getAttempt(i.id as string),
  );
  tool(
    "gumption_update_attempt",
    "Correct an attempt",
    "Correct editable attempt fields without rewriting its snapshot.",
    { id: z.string(), patch },
    write,
    (i) => service.updateAttempt(i.id as string, i.patch),
  );
  tool(
    "gumption_delete_attempt",
    "Delete an attempt",
    "Delete an attempt's private content while retaining the completed draw.",
    { id: z.string() },
    destructive,
    (i) => service.deleteAttempt(i.id as string),
  );
  tool(
    "gumption_list_attempts",
    "Browse attempts",
    "List attempts newest first with inclusive start and exclusive end filters.",
    {
      limit: z.number().int().min(1).max(100).default(50),
      cursor: z.string().optional(),
      start: z.string().optional(),
      end: z.string().optional(),
      outcome: outcome.optional(),
    },
    read,
    (i) => service.listAttempts(i as never),
  );
  tool(
    "gumption_create_prompt",
    "Add a prompt",
    "Create a custom prompt subject to safety constraints.",
    { prompt: patch, idempotency_key: z.string().min(1).max(128).optional() },
    write,
    (i) =>
      service.createPrompt(i.prompt, i.idempotency_key as string | undefined),
  );
  tool(
    "gumption_update_prompt",
    "Edit a prompt",
    "Patch a prompt; existing draw snapshots remain immutable.",
    { id: z.string(), patch },
    write,
    (i) => service.updatePrompt(i.id as string, i.patch),
  );
  tool(
    "gumption_archive_prompt",
    "Archive a prompt",
    "Archive a prompt from future selection while preserving history.",
    { id: z.string() },
    write,
    (i) => service.archivePrompt(i.id as string),
  );
  tool(
    "gumption_list_prompts",
    "Browse prompts",
    "List prompts newest first, a page at a time. Pass next_cursor back as cursor for the next page.",
    {
      limit: z.number().int().min(1).max(100).default(50),
      cursor: z.string().optional(),
    },
    read,
    (i) => service.listPrompts(i),
  );
  tool(
    "gumption_get_preferences",
    "See preferences",
    "Get prompt and quiet-hour preferences.",
    {},
    read,
    () => service.getPreferences(),
  );
  tool(
    "gumption_update_preferences",
    "Change preferences",
    "Patch preferences and skip an incompatible active draw.",
    { patch },
    write,
    (i) => service.updatePreferences(i.patch),
  );
  tool(
    "gumption_configure_reminders",
    "Set a reminder",
    "Create a reminder without an ID or update one with an ID.",
    { id: z.string().optional(), schedule: patch },
    write,
    (i) => service.configureReminder(i.schedule, i.id as string | undefined),
  );
  tool(
    "gumption_list_reminders",
    "List reminders",
    "List persisted in-app reminder schedules.",
    {},
    read,
    () => service.listReminders(),
  );
  tool(
    "gumption_list_reminder_inbox",
    "Read reminder invitations",
    "Read delivered reminder invitations.",
    {},
    read,
    () => service.listReminderInbox(),
  );
  tool(
    "gumption_delete_reminder",
    "Delete a reminder",
    "Delete one reminder schedule and its invitations.",
    { id: z.string() },
    destructive,
    (i) => service.deleteReminder(i.id as string),
  );
  tool(
    "gumption_get_progress",
    "See progress",
    "Get draw, skip, attempt, outcome, and paired-rating counts for a range.",
    { start: z.string(), end: z.string() },
    read,
    (i) => service.getProgress(i.start as string, i.end as string),
  );
  server.registerResource(
    "gumption-dashboard",
    dashboardPageUri,
    {
      title: "Gumption dashboard",
      description: "Draws the card that gumption_show_dashboard returns.",
      mimeType: dashboardPageType,
    },
    (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: dashboardPageType,
          text: dashboardPage(),
          _meta: { ui: { prefersBorder: false } },
        },
      ],
    }),
  );
  server.registerTool(
    "gumption_show_dashboard",
    {
      title: "Show the dashboard",
      description: dashboardDescription,
      inputSchema: {
        timezone: ianaTimezone
          .optional()
          .describe(
            "The person's IANA time zone. Left out, days follow the one in their preferences.",
          ),
      },
      annotations: read,
      _meta: { ui: { resourceUri: dashboardPageUri } },
    },
    ({ timezone }) => {
      const result = service.getDashboard(timezone);
      if (!result.ok) return response(result);
      return {
        content: [{ type: "text", text: dashboardSummary(result.data) }],
        structuredContent: result.data,
      };
    },
  );
  server.registerTool(
    "gumption_show_history",
    {
      title: "Show the history",
      description: historyDescription,
      inputSchema: {},
      annotations: read,
      _meta: { ui: { visibility: ["app"] } },
    },
    () => ({
      content: [{ type: "text", text: historySummary }],
      structuredContent: service.getHistory(),
    }),
  );
  if (hosted) {
    tool(
      "gumption_export_data",
      "Export practice history",
      "Return your Workshop records as versioned JSON.",
      {},
      read,
      () => ({ ok: true, data: service.exportSnapshot() }),
    );
  } else {
    tool(
      "gumption_export_data",
      "Export practice history",
      "Export all local user records as versioned JSON or a CSV bundle.",
      { format: z.enum(["json", "csv"]), directory: z.string().min(1) },
      read,
      (i) =>
        service.exportData(i.format as "json" | "csv", i.directory as string),
    );
  }
  tool(
    "gumption_delete_all_data",
    "Delete everything",
    "Delete all user data after the exact confirmation phrase.",
    { confirmation: z.string() },
    destructive,
    (i) => service.deleteAllData(i.confirmation as string),
  );
  return server;
}
export async function runMcp(
  service: GumptionService,
  onClose: () => void = () => undefined,
  hosted = false,
): Promise<void> {
  const server = createMcpServer(service, hosted);
  server.server.onclose = onClose;
  try {
    await server.connect(new StdioServerTransport());
  } catch (error) {
    onClose();
    throw error;
  }
}
