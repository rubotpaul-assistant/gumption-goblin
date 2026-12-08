import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

type Result<T> =
  { ok: true; data: T } | { ok: false; error: { message: string } };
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
  const response = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  return response.json() as Promise<Result<T>>;
};

function App(): React.JSX.Element {
  const [draw, setDraw] = useState<Draw | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [message, setMessage] = useState("Ready when you are.");
  const [after, setAfter] = useState(0);
  const [outcome, setOutcome] = useState("no");
  const refresh = async () => {
    const current = await call<Draw>("/api/current");
    setDraw(current.ok ? current.data : null);
    const history = await call<{ items: Attempt[] }>("/api/attempts");
    if (history.ok) setAttempts(history.data.items);
  };
  useEffect(() => {
    void refresh();
  }, []);
  const drawPrompt = async () => {
    const result = await call<Draw>("/api/draw", {
      method: "POST",
      body: "{}",
    });
    if (result.ok) {
      setDraw(result.data);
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
        after_rating: outcome === "not_attempted" ? null : after,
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
                  onClick={() => void rate(value)}
                  aria-pressed={draw.before_rating === value}
                >
                  {value}
                </button>
              ))}
            </fieldset>
            <div className="row">
              <button
                onClick={() =>
                  void call(`/api/draws/${draw.id}/skip`, {
                    method: "POST",
                    body: JSON.stringify({ draw_next: true }),
                  }).then(refresh)
                }
              >
                Skip freely
              </button>
            </div>
            <h3>Record what happened</h3>
            <label>
              Outcome
              <select
                value={outcome}
                onChange={(event) => setOutcome(event.target.value)}
              >
                <option value="yes">Yes</option>
                <option value="no">No</option>
                <option value="partial">Partial</option>
                <option value="no_response">No response</option>
                <option value="not_attempted">Not attempted</option>
              </select>
            </label>
            {outcome !== "not_attempted" && (
              <label>
                After nervousness
                <input
                  type="number"
                  min="0"
                  max="4"
                  step="1"
                  value={after}
                  onChange={(event) => setAfter(Number(event.target.value))}
                />
              </label>
            )}
            <button className="primary" onClick={() => void complete()}>
              Save attempt
            </button>
          </>
        ) : (
          <div className="empty">
            <p>No active challenge.</p>
            <button className="primary" onClick={() => void drawPrompt()}>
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
                {item.outcome}
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">
            No attempts yet. Skips never count against you.
          </p>
        )}
      </section>
      <section aria-labelledby="settings">
        <h2 id="settings">Preferences, reminders & privacy</h2>
        <p>
          Prompt filters, reminder schedules, export, and deletion are available
          through the local API and MCP. Reminders appear only while this
          application is running.
        </p>
        <a href="/api/export?format=json">Export local JSON</a>
      </section>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
