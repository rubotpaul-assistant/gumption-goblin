import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyInstance } from "fastify";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { GumptionService } from "./service";

const id = z.object({ id: z.string() });
const completion = z
  .object({
    attempted_at: z.string(),
    after_rating: z.unknown(),
    outcome: z.enum(["yes", "no", "partial", "no_response", "not_attempted"]),
    note: z.string().max(2000).nullable().optional(),
  })
  .strict();

export function createHttpServer(service: GumptionService): FastifyInstance {
  const app = Fastify({ logger: false });
  const uiRoot = join(process.cwd(), "dist-ui");
  if (existsSync(uiRoot)) void app.register(fastifyStatic, { root: uiRoot });
  app.addHook("onRequest", async (request) => {
    const host = request.headers.host ?? "";
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)) {
      throw Object.assign(
        new Error("Use the loopback address for this service"),
        { statusCode: 403 },
      );
    }
    const origin = request.headers.origin;
    if (origin && origin !== new URL("http://" + host).origin) {
      throw Object.assign(new Error("Cross-origin requests are not allowed"), {
        statusCode: 403,
      });
    }
  });
  app.get("/api/export", async (_request, reply) =>
    reply
      .header("Cache-Control", "no-store")
      .header(
        "Content-Disposition",
        'attachment; filename="gumption-export.json"',
      )
      .send(service.exportSnapshot()),
  );
  app.get("/api/preferences", async () => service.getPreferences());
  app.patch("/api/preferences", async (request) =>
    service.updatePreferences(request.body),
  );
  app.get("/api/prompts", async () => service.listPrompts());
  app.post("/api/prompts", async (request) =>
    service.createPrompt(
      request.body,
      request.headers["idempotency-key"] as string | undefined,
    ),
  );
  app.patch("/api/prompts/:id", async (request) =>
    service.updatePrompt(id.parse(request.params).id, request.body),
  );
  app.post("/api/prompts/:id/archive", async (request) =>
    service.archivePrompt(id.parse(request.params).id),
  );
  app.get("/api/current", async () => service.getCurrentPrompt());
  app.post("/api/draw", async () => service.drawPrompt());
  app.post("/api/draws/:id/rate-before", async (request) =>
    service.rateBefore(
      id.parse(request.params).id,
      z.object({ rating: z.unknown() }).strict().parse(request.body).rating,
    ),
  );
  app.post("/api/draws/:id/skip", async (request) => {
    const body = z
      .object({
        reason: z.string().max(500).nullable().optional(),
        draw_next: z.boolean().optional(),
      })
      .strict()
      .parse(request.body);
    return service.skipPrompt(
      id.parse(request.params).id,
      body.reason ?? null,
      body.draw_next ?? true,
    );
  });
  app.post("/api/draws/:id/complete", async (request) =>
    service.completeAttempt(
      id.parse(request.params).id,
      completion.parse(request.body),
      request.headers["idempotency-key"] as string | undefined,
    ),
  );
  app.get("/api/attempts", async (request) =>
    service.listAttempts(
      z
        .object({
          limit: z.coerce.number().int().optional(),
          cursor: z.string().optional(),
          start: z.string().optional(),
          end: z.string().optional(),
          outcome: z
            .enum(["yes", "no", "partial", "no_response", "not_attempted"])
            .optional(),
        })
        .strict()
        .parse(request.query),
    ),
  );
  app.get("/api/attempts/:id", async (request) =>
    service.getAttempt(id.parse(request.params).id),
  );
  app.patch("/api/attempts/:id", async (request) =>
    service.updateAttempt(id.parse(request.params).id, request.body),
  );
  app.delete("/api/attempts/:id", async (request) =>
    service.deleteAttempt(id.parse(request.params).id),
  );
  app.get("/api/progress", async (request) => {
    const query = z
      .object({ start: z.string(), end: z.string() })
      .strict()
      .parse(request.query);
    return service.getProgress(query.start, query.end);
  });
  app.get("/api/reminders", async () => service.listReminders());
  app.post("/api/reminders", async (request) =>
    service.configureReminder(request.body),
  );
  app.patch("/api/reminders/:id", async (request) =>
    service.configureReminder(request.body, id.parse(request.params).id),
  );
  app.delete("/api/reminders/:id", async (request) =>
    service.deleteReminder(id.parse(request.params).id),
  );
  app.get("/api/reminder-inbox", async () => service.listReminderInbox());
  app.post("/api/export", async (request) => {
    const body = z
      .object({ format: z.enum(["json", "csv"]), directory: z.string().min(1) })
      .strict()
      .parse(request.body);
    return service.exportData(body.format, body.directory);
  });
  app.delete("/api/data", async (request) =>
    service.deleteAllData(
      z.object({ confirmation: z.string() }).strict().parse(request.body)
        .confirmation,
    ),
  );
  app.get("/health", async () => ({ ok: true, data: { status: "ready" } }));
  app.setErrorHandler((error, _request, reply) => {
    const typed = error as { statusCode?: number; message?: string };
    const status = typed.statusCode ?? 400;
    void reply.status(status).send({
      ok: false,
      error: {
        code: status === 403 ? "UNAUTHORIZED" : "VALIDATION_ERROR",
        message:
          status === 403
            ? (typed.message ?? "Origin rejected")
            : "Check the submitted fields and try again.",
        field: null,
      },
    });
  });
  return app;
}
