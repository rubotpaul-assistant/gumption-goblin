/**
 * The Gumption dashboard: the streak, the next ask and the asks already tried.
 *
 * dashboard/goblin-dashboard.html is an exact copy of the page built in
 * workshop-dashboard/ in Geoffe-Ga/geoffe-gallinger. Change it there, then copy
 * it here.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { localDate } from "./calendar";
import type { Outcome } from "./domain";

export const dashboardLink =
  "https://geoffe-gallinger.com/workshop/gumption-goblin/dashboard/";
export const dashboardPageUri = "ui://gumption-goblin/dashboard.html";
export const dashboardPageType = "text/html;profile=mcp-app";
export const dashboardDescription = [
  "Show the Gumption dashboard: your streak, your next ask and the asks you've",
  "tried. Call this when the person asks to see, open, check on or link it, or",
  "asks about their streak, next ask or progress. You may also offer it once in",
  "a conversation, in one short sentence, after an attempt is saved. Wait for a",
  "yes, and drop it after a no. A no counts as a try. If the chat can't draw the",
  "card, give the one-line summary and the link from the result. When the card",
  "shows, don't repeat it in words. Always pass the person's time zone when you",
  "know it.",
].join(" ");

/** One ask that was made. It carries no note and no nervousness rating. */
export interface TriedAsk {
  title: string;
  attempted_at: string;
  outcome: Exclude<Outcome, "not_attempted">;
}
export interface DashboardInput {
  /** Newest first. */
  tried: TriedAsk[];
  /** The active draw's wording, or null when nothing is drawn. */
  nextAsk: string | null;
  timezone: string;
  now: Date;
}
type Mark = "yes" | "no" | "partly" | null;
export type Dashboard = {
  version: 1;
  goblin: "gumption";
  empty: boolean;
  main: { value: string; label: string } | null;
  line: string;
  bubbles: { glyph: string; value: string; label: string }[];
  action: { label: string; say: string };
  link: string;
  streak: { days: number };
  next: { text: string } | null;
  list?: { done: { title: string; mark: Mark }[]; done_total: number };
};

const listed = 20;
const marks: Record<TriedAsk["outcome"], Mark> = {
  yes: "yes",
  no: "no",
  partial: "partly",
  no_response: null,
};
const shown = (count: number) => count.toLocaleString("en-US");
const asks = (count: number) =>
  `${shown(count)} ${count === 1 ? "ask" : "asks"}`;
const days = (count: number) => (count === 1 ? "day" : "days");
const dayBefore = (date: string) =>
  new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000)
    .toISOString()
    .slice(0, 10);

/** Read the bundled page. The path holds for src/, dist/ and the image. */
export const dashboardPage = () =>
  readFileSync(
    join(__dirname, "..", "dashboard", "goblin-dashboard.html"),
    "utf8",
  );

/** Consecutive local days with an ask. A today without one yet ends nothing. */
function streakDays({ tried, timezone, now }: DashboardInput): number {
  const dates = new Set(
    tried.map((ask) => localDate(new Date(ask.attempted_at), timezone)),
  );
  let date = localDate(now, timezone);
  if (!dates.has(date)) date = dayBefore(date);
  let count = 0;
  for (; dates.has(date); date = dayBefore(date)) count += 1;
  return count;
}

export function buildDashboard(input: DashboardInput): Dashboard {
  const { tried, nextAsk } = input;
  const streak = streakDays(input);
  const count = (outcome: TriedAsk["outcome"]) =>
    shown(tried.filter((ask) => ask.outcome === outcome).length);
  const unanswered = tried.filter(
    (ask) => ask.outcome === "no_response",
  ).length;
  const common = {
    version: 1 as const,
    goblin: "gumption" as const,
    action:
      nextAsk === null
        ? { label: "Draw an ask", say: "Draw me a new ask." }
        : { label: "I asked", say: "I made my ask. Let's record it." },
    link: dashboardLink,
    streak: { days: streak },
    next: nextAsk === null ? null : { text: nextAsk },
  };
  if (!tried.length)
    return {
      ...common,
      empty: true,
      main: null,
      line: "No asks yet, and no rush",
      bubbles: [],
    };
  return {
    ...common,
    empty: false,
    main: streak
      ? { value: shown(streak), label: `${days(streak)} in a row` }
      : { value: "Day 1", label: "when you like" },
    line: unanswered
      ? `${asks(tried.length)} tried, ${shown(unanswered)} with no answer`
      : `${asks(tried.length)} tried so far`,
    bubbles: [
      { glyph: "yes", value: count("yes"), label: "said yes" },
      { glyph: "no", value: count("no"), label: "said no" },
      { glyph: "partly", value: count("partial"), label: "partly" },
    ],
    list: {
      done: tried
        .slice(0, listed)
        .map(({ title, outcome }) => ({ title, mark: marks[outcome] })),
      done_total: tried.length,
    },
  };
}

/** Say the same in one line, for a chat that can't draw the card. */
export function dashboardSummary(dashboard: Dashboard): string {
  const { list, streak, next } = dashboard;
  const run = streak.days
    ? `${shown(streak.days)} ${days(streak.days)} in a row, `
    : "";
  const sentences = [
    list ? `${run}${asks(list.done_total)} tried.` : `${dashboard.line}.`,
  ];
  if (next) {
    const text = next.text.replace(/\s+/g, " ");
    sentences.push(`Next ask: ${text}${/[.!?]$/.test(text) ? "" : "."}`);
  }
  return `${sentences.join(" ")} Dashboard: ${dashboard.link}`;
}
