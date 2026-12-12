import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: { message: string; code?: string } };
type Draw = {
  id: string;
  prompt_snapshot: { title: string; invitation_text: string };
  before_rating: number | null;
};
type Attempt = {
  id: string;
  attempted_at: string;
  outcome: string;
  note: string | null;
};
const call = async <T,>(
  path: string,
  init?: RequestInit,
): Promise<Result<T>> => {
  try {
    const response = await fetch(path, {
      ...init,
      headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
    });
    const result = (await response.json()) as Result<T>;
    if (typeof result.ok !== "boolean") throw new Error("Unexpected response");
    return result;
  } catch {
    return {
      ok: false,
      error: {
        message:
          "Couldn’t reach Gumption Goblin. Check the local app and try again.",
      },
    };
  }
};

function App(): React.JSX.Element {
  const [draw, setDraw] = useState<Draw | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [message, setMessage] = useState("Ready when you are.");
  const [after, setAfter] = useState("");
  const [busy, setBusy] = useState(true);
  const [cursor, setCursor] = useState<string | null>(null);
  const [inbox, setInbox] = useState<{ id: string; message: string }[]>([]);
  const [outcome, setOutcome] = useState("");
  const refresh = async () => {
    const [current, history, reminders] = await Promise.all([
      call<Draw>("/api/current"),
      call<{ items: Attempt[]; next_cursor: string | null }>("/api/attempts"),
      call<{ items: { id: string; message: string }[] }>("/api/reminder-inbox"),
    ]);
    if (current.ok) setDraw(current.data);
    else if (current.error.code === "NOT_FOUND") setDraw(null);
    else setMessage(current.error.message);
    if (history.ok) {
      setAttempts(history.data.items);
      setCursor(history.data.next_cursor);
    } else setMessage(history.error.message);
    if (reminders.ok) setInbox(reminders.data.items);
    else setMessage(reminders.error.message);
  };
  useEffect(() => {
    void refresh().finally(() => setBusy(false));
  }, []);
  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  };
  const loadMore = async () => {
    if (!cursor) return;
    const result = await call<{ items: Attempt[]; next_cursor: string | null }>(
      "/api/attempts?cursor=" + encodeURIComponent(cursor),
    );
    if (result.ok) {
      setAttempts((current) => [...current, ...result.data.items]);
      setCursor(result.data.next_cursor);
    } else setMessage(result.error.message);
  };
  const skip = async () => {
    if (!draw) return;
    const result = await call<{
      next_draw: Draw | null;
      reason: string | null;
    }>(`/api/draws/${draw.id}/skip`, {
      method: "POST",
      body: JSON.stringify({ draw_next: true }),
    });
    if (!result.ok) {
      setMessage(result.error.message);
      return;
    }
    setDraw(result.data.next_draw);
    setAfter("");
    setOutcome("");
    setMessage(result.data.reason ?? "Skipped. A new challenge is ready.");
  };
  const drawPrompt = async () => {
    const result = await call<Draw>("/api/draw", {
      method: "POST",
      body: "{}",
    });
    if (result.ok) {
      setDraw(result.data);
      setAfter("");
      setOutcome("");
      setMessage("Accept no immediately and graciously.");
    } else setMessage(result.error.message);
  };
  const rate = async (rating: number) => {
    if (!draw) return;
    const result = await call<Draw>(`/api/draws/${draw.id}/rate-before`, {
      method: "POST",
      body: JSON.stringify({ rating }),
    });
    if (result.ok) setDraw(result.data);
    else setMessage(result.error.message);
  };
  const complete = async () => {
    if (!draw) return;
    const result = await call<Attempt>(`/api/draws/${draw.id}/complete`, {
      method: "POST",
      body: JSON.stringify({
        attempted_at: new Date().toISOString(),
        after_rating: outcome === "not_attempted" ? null : Number(after),
        outcome,
        note: null,
      }),
    });
    if (result.ok) {
      setMessage("Practice recorded. Respecting the answer is the win.");
      await refresh();
    } else setMessage(result.error.message);
  };
  return (
    <main>
      <header>
        <p className="eyebrow">LOCAL-FIRST PRACTICE</p>
        <h1>Gumption Goblin</h1>
        <p>Practice clear, respectful requests—and hear “no” with grace.</p>
      </header>
      <p role="status" className="status">
        {message}
      </p>
      <section aria-labelledby="challenge">
        <h2 id="challenge">Current challenge</h2>
        {draw ? (
          <>
            <h3>{draw.prompt_snapshot.title}</h3>
            <blockquote>{draw.prompt_snapshot.invitation_text}</blockquote>
            <fieldset>
              <legend>Before: how nervous?</legend>
              {[0, 1, 2, 3, 4].map((value) => (
                <button
                  key={value}
                  disabled={busy}
                  onClick={() => void run(() => rate(value))}
                  aria-pressed={draw.before_rating === value}
                >
                  {value}
                </button>
              ))}
            </fieldset>
            <div className="row">
              <button disabled={busy} onClick={() => void run(skip)}>
                Skip freely
              </button>
            </div>
            <h3>Record what happened</h3>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void run(complete);
              }}
            >
              <label>
                Outcome
                <select
                  required
                  value={outcome}
                  onChange={(event) => setOutcome(event.target.value)}
                >
                  <option value="">Choose an outcome</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                  <option value="partial">Partial</option>
                  <option value="no_response">No response</option>
                  <option value="not_attempted">Not attempted</option>
                </select>
              </label>
              {outcome && outcome !== "not_attempted" && (
                <label>
                  After nervousness (0–4)
                  <input
                    type="number"
                    required
                    min="0"
                    max="4"
                    step="1"
                    value={after}
                    onChange={(event) => setAfter(event.target.value)}
                  />
                </label>
              )}
              <button className="primary" type="submit" disabled={busy}>
                Save attempt
              </button>
            </form>
          </>
        ) : (
          <div className="empty">
            <p>No active challenge.</p>
            <button
              className="primary"
              disabled={busy}
              onClick={() => void run(drawPrompt)}
            >
              Draw a safe prompt
            </button>
          </div>
        )}
      </section>
      <section aria-labelledby="history">
        <h2 id="history">Attempt history</h2>
        {attempts.length ? (
          <ul>
            {attempts.map((item) => (
              <li key={item.id}>
                <time>{new Date(item.attempted_at).toLocaleString()}</time> —{" "}
                {item.outcome.replaceAll("_", " ")}
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">
            No attempts yet. Skips never count against you.
          </p>
        )}
        {cursor && (
          <button disabled={busy} onClick={() => void run(loadMore)}>
            Load older attempts
          </button>
        )}
      </section>
      <section aria-labelledby="settings">
        <h2 id="settings">Preferences, reminders & privacy</h2>
        <p>
          Prompt filters, reminder schedules, export, and deletion are available
          through the local API and MCP. Reminders appear only while this
          application is running.
        </p>
        {inbox.length > 0 && (
          <>
            <h3>Reminder inbox</h3>
            <ul>
              {inbox.map((item) => (
                <li key={item.id}>{item.message}</li>
              ))}
            </ul>
          </>
        )}
        <a href="/api/export" download="gumption-export.json">
          Export local JSON
        </a>
      </section>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
