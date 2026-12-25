/**
 * The Gumption history: a year of asks, how hard they were, and nerves before
 * and after. The dashboard page asks for it when a person opens their history.
 */
import { askLevel, askLevels, type AskLevel } from "./domain";

/** One ask that was made, without how it was answered and without the note. */
export interface PastAsk {
  title: string;
  /** When it was made, as a UTC instant. */
  at: string;
  /** From 1 to 5, as it was when the ask was drawn. */
  level: number;
  before: number | null;
  after: number | null;
}
export interface HistoryLevel {
  name: AskLevel;
  count: number;
  /** How many of them have both ratings; the averages use only those. */
  rated: number;
  before: number | null;
  after: number | null;
}
export type History = {
  version: 1;
  goblin: "gumption";
  kind: "asks";
  levels: HistoryLevel[];
  asks: PastAsk[];
  total: number;
};

export const historyDescription = [
  "The past year of asks for the dashboard page: how many were easy, medium and",
  "hard, nervousness before and after, and each ask's title, date and ratings.",
  "No notes, and nothing about how an ask was answered.",
].join(" ");
export const historySummary = "History for the dashboard page.";

const listed = 200;
const yearOfDays = 365 * 86_400_000;

/** The first moment the history covers. */
export const historyStart = (now: Date) =>
  new Date(now.getTime() - yearOfDays).toISOString();

const average = (ratings: number[]) =>
  ratings.length
    ? Math.round(
        (ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length) *
          10,
      ) / 10
    : null;

function levelHistory(name: AskLevel, asks: PastAsk[]): HistoryLevel {
  const group = asks.filter((ask) => askLevel(ask.level) === name);
  const rated = group.flatMap(({ before, after }) =>
    before === null || after === null ? [] : [{ before, after }],
  );
  return {
    name,
    count: group.length,
    rated: rated.length,
    before: average(rated.map((ask) => ask.before)),
    after: average(rated.map((ask) => ask.after)),
  };
}

/** Lay out the asks of one year, given newest first. */
export const buildHistory = (asks: PastAsk[]): History => ({
  version: 1,
  goblin: "gumption",
  kind: "asks",
  levels: askLevels.map((name) => levelHistory(name, asks)),
  asks: asks.slice(0, listed),
  total: asks.length,
});
