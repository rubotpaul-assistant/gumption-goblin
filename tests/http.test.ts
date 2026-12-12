import { createHttpServer, GumptionService, openDatabase } from "../src";
describe("HTTP", () => {
  test("shares service behavior and blocks foreign browser origins", async () => {
    const app = createHttpServer(new GumptionService(openDatabase(":memory:")));
    const health = await app.inject({ method: "GET", url: "/health" });
    expect(health.json()).toEqual({ ok: true, data: { status: "ready" } });
    const blocked = await app.inject({
      method: "POST",
      url: "/api/draw",
      headers: { origin: "https://evil.example" },
    });
    expect(blocked.statusCode).toBe(403);
    const draw = await app.inject({
      method: "POST",
      url: "/api/draw",
      headers: { host: "127.0.0.1:3210", origin: "http://127.0.0.1:3210" },
    });
    expect(draw.json()).toMatchObject({ ok: true, data: { status: "active" } });
    await app.close();
  });
  test("returns safe validation errors", async () => {
    const app = createHttpServer(new GumptionService(openDatabase(":memory:")));
    const result = await app.inject({
      method: "POST",
      url: "/api/prompts",
      payload: { title: "private content only" },
    });
    expect(result.statusCode).toBe(200);
    expect(result.json()).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    });
    for (const entry of [
      {
        method: "PATCH",
        url: "/api/prompts/missing",
        payload: { active: true },
      },
      { method: "POST", url: "/api/prompts/missing/archive", payload: {} },
      { method: "GET", url: "/api/attempts/not-a-uuid" },
      { method: "PATCH", url: "/api/attempts/not-a-uuid", payload: {} },
      { method: "DELETE", url: "/api/attempts/not-a-uuid" },
      { method: "POST", url: "/api/reminders", payload: {} },
      { method: "PATCH", url: "/api/reminders/not-a-uuid", payload: {} },
      { method: "DELETE", url: "/api/reminders/not-a-uuid" },
      { method: "POST", url: "/api/export", payload: {} },
    ]) {
      const response = await app.inject(entry);
      expect(response.json()).toMatchObject({
        ok: false,
        error: { code: expect.any(String) },
      });
    }
    await app.close();
  });
  test("exposes history, prompt, progress, reminder, export, and deletion parity", async () => {
    const app = createHttpServer(
      new GumptionService(
        openDatabase(":memory:"),
        () => new Date("2026-01-01T12:00:00Z"),
        () => 0,
      ),
    );
    const request = async (method: string, url: string, payload?: unknown) =>
      (await app.inject({ method, url, payload })).json();
    expect(await request("GET", "/api/preferences")).toMatchObject({
      ok: true,
    });
    expect(
      await request("PATCH", "/api/preferences", { min_difficulty: 1 }),
    ).toMatchObject({ ok: true });
    const created = await request("POST", "/api/prompts", {
      title: "Pick a game",
      invitation_text:
        "Ask an opted-in adult peer if you may choose the shared game.",
      category: "social",
      difficulty: 1,
      modality: "text",
      accessibility_tags: [],
      accessibility_notes: null,
      active: true,
      safety_flags: [],
      exclusion_notes: null,
    });
    const promptId = created.data.id;
    expect(
      await request("PATCH", `/api/prompts/${promptId}`, {
        title: "Pick our game",
      }),
    ).toMatchObject({ ok: true });
    expect(await request("GET", "/api/prompts")).toMatchObject({ ok: true });
    const draw = await request("POST", "/api/draw", {});
    expect(await request("GET", "/api/current")).toMatchObject({ ok: true });
    await request("POST", `/api/draws/${draw.data.id}/rate-before`, {
      rating: 2,
    });
    await request("POST", `/api/draws/${draw.data.id}/skip`, {
      reason: null,
      draw_next: false,
    });
    const redrawn = await request("POST", "/api/draw", {});
    const skipped = await request(
      "POST",
      `/api/draws/${redrawn.data.id}/skip`,
      {},
    );
    const activeId = skipped.data.next_draw.id;
    const attempt = await request("POST", `/api/draws/${activeId}/complete`, {
      attempted_at: "2026-01-01T12:10:00Z",
      after_rating: 1,
      outcome: "no",
    });
    expect(
      await request("GET", `/api/attempts/${attempt.data.id}`),
    ).toMatchObject({ ok: true });
    expect(
      await request("PATCH", `/api/attempts/${attempt.data.id}`, {
        note: "updated",
      }),
    ).toMatchObject({ ok: true });
    expect(
      await request("GET", "/api/attempts?limit=1&outcome=no"),
    ).toMatchObject({ ok: true });
    expect(
      await request(
        "GET",
        "/api/progress?start=2026-01-01T00%3A00%3A00Z&end=2026-01-02T00%3A00%3A00Z",
      ),
    ).toMatchObject({ ok: true });
    expect(
      await request("DELETE", `/api/attempts/${attempt.data.id}`),
    ).toMatchObject({ ok: true });
    expect(
      await request("POST", `/api/prompts/${promptId}/archive`, {}),
    ).toMatchObject({ ok: true });
    const schedule = await request("POST", "/api/reminders", {
      days_of_week: [4],
      local_time: "09:00",
      timezone: "UTC",
      enabled: false,
      paused: false,
      quiet_hours_enabled: false,
      quiet_hours_start: null,
      quiet_hours_end: null,
    });
    expect(
      await request("PATCH", `/api/reminders/${schedule.data.id}`, {
        paused: true,
      }),
    ).toMatchObject({ ok: true });
    expect(await request("GET", "/api/reminders")).toMatchObject({ ok: true });
    expect(await request("GET", "/api/reminder-inbox")).toMatchObject({
      ok: true,
    });
    expect(
      await request("DELETE", `/api/reminders/${schedule.data.id}`),
    ).toMatchObject({ ok: true });
    expect(
      await request("DELETE", "/api/data", { confirmation: "wrong" }),
    ).toMatchObject({ ok: false });
    await app.close();
  });
});

test("serves private downloadable JSON and accepts same-origin local requests", async () => {
  const app = createHttpServer(new GumptionService(openDatabase(":memory:")));
  const result = await app.inject({
    method: "GET",
    url: "/api/export",
    headers: { host: "localhost:3210", origin: "http://localhost:3210" },
  });
  expect(result.statusCode).toBe(200);
  expect(result.headers["content-disposition"]).toContain(
    "gumption-export.json",
  );
  expect(result.headers["cache-control"]).toBe("no-store");
  expect(result.json()).toMatchObject({ schema_version: 1, attempts: [] });
  for (const headers of [
    { host: "localhost:3210", origin: "http://localhost:8210" },
    { host: "invalid.example" },
  ]) {
    expect(
      (await app.inject({ method: "GET", url: "/api/export", headers }))
        .statusCode,
    ).toBe(403);
  }
  await app.close();
});
