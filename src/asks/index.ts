import { food } from "./food";
import { friends } from "./friends";
import { letters } from "./letters";
import { nearby } from "./nearby";
import { outings } from "./outings";
import { shops } from "./shops";
import type { AskText, BuiltInAsk } from "./types";

export type { BuiltInAsk } from "./types";

/**
 * Marks asks made to someone at work. It is not a prohibited flag: a person who
 * would rather not ask staff adds it to `excluded_safety_flags`.
 */
export const asksStaff = "asks_staff";

const withFlags =
  (...safety_flags: string[]) =>
  (text: AskText): BuiltInAsk => ({
    ...text,
    accessibility_tags: [],
    accessibility_notes: null,
    active: true,
    safety_flags,
    exclusion_notes: null,
  });

/**
 * The starter asks. Each should get a "no" almost every time, because of what is
 * asked for and not because of how. Difficulty is how exposed the ask feels.
 * docs/decisions.md lists the rules a new ask has to meet.
 */
export const builtInAsks: BuiltInAsk[] = [
  ...[...friends, ...nearby].map(withFlags()),
  ...[...food, ...shops, ...outings, ...letters].map(withFlags(asksStaff)),
];
