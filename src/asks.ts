import type { PromptInput } from "./domain";

export interface BuiltInAsk extends PromptInput {
  id: string;
}

/**
 * Marks asks made to someone at work. It is not a prohibited flag: a person who
 * would rather not ask staff adds it to `excluded_safety_flags`.
 */
export const asksStaff = "asks_staff";

const peer = {
  accessibility_tags: [],
  accessibility_notes: null,
  active: true,
  safety_flags: [],
  exclusion_notes: null,
};
const staff = { ...peer, safety_flags: [asksStaff] };

/**
 * The starter asks. Each should get a "no" almost every time, because of what is
 * asked for and not because of how. Difficulty is how exposed the ask feels.
 * docs/decisions.md lists the rules a new ask has to meet.
 */
export const builtInAsks: BuiltInAsk[] = [
  {
    id: "builtin-rename-the-pet",
    title: "Rename the pet",
    invitation_text:
      "Text an adult friend who has a pet and ask if they'll rename it after you.",
    category: "social",
    difficulty: 1,
    modality: "text",
    ...peer,
  },
  {
    id: "builtin-move-a-birthday",
    title: "Move a birthday",
    invitation_text:
      "Email an adult friend and ask if they'll move their birthday to a month that suits you better.",
    category: "planning",
    difficulty: 1,
    modality: "email",
    ...peer,
  },
  {
    id: "builtin-every-movie",
    title: "Every movie, forever",
    invitation_text:
      "Call an adult friend and ask if you can pick every movie you two watch from now on.",
    category: "social",
    difficulty: 1,
    modality: "phone",
    ...peer,
  },
  {
    id: "builtin-favorite-mug",
    title: "The favorite mug",
    invitation_text:
      "Ask an adult friend if you can keep their favorite mug for good.",
    category: "social",
    difficulty: 1,
    modality: "in_person",
    ...peer,
  },
  {
    id: "builtin-stick-of-gum",
    title: "A stick of gum",
    invitation_text:
      "In a busy public place, ask an adult who isn't chewing gum if they have a stick of gum to spare.",
    category: "social",
    difficulty: 2,
    modality: "in_person",
    ...peer,
  },
  {
    id: "builtin-bakery-batteries",
    title: "Batteries at the bakery",
    invitation_text:
      "When nobody is waiting at a bakery, ask if they sell batteries.",
    category: "practical",
    difficulty: 2,
    modality: "in_person",
    ...staff,
  },
  {
    id: "builtin-every-saturday",
    title: "Every Saturday",
    invitation_text:
      "Text an adult friend and ask if you can have all of their Saturdays for the next year.",
    category: "planning",
    difficulty: 2,
    modality: "text",
    ...peer,
  },
  {
    id: "builtin-quiet-podcast",
    title: "A very quiet podcast",
    invitation_text:
      "Email a podcast you like and ask if the next episode can open with ten minutes of silence.",
    category: "creative",
    difficulty: 2,
    modality: "email",
    ...staff,
  },
  {
    id: "builtin-burger-refill",
    title: "A burger refill",
    invitation_text:
      "After you finish a burger at a counter-service place, wait until nobody is in line and ask if burgers come with free refills.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
    ...staff,
  },
  {
    id: "builtin-play-it-again",
    title: "Play it again",
    invitation_text:
      "After a movie, when nobody is waiting at the counter, ask if the theater will play it again just for you.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
    ...staff,
  },
  {
    id: "builtin-half-a-stamp",
    title: "Half a stamp",
    invitation_text:
      "When a post office counter is quiet, ask if you can buy half a stamp.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
    ...staff,
  },
  {
    id: "builtin-ten-year-loan",
    title: "A ten-year loan",
    invitation_text:
      "Call a library at a quiet hour and ask if you can borrow a book for ten years.",
    category: "practical",
    difficulty: 3,
    modality: "phone",
    ...staff,
  },
  {
    id: "builtin-cereal-box",
    title: "Name on the box",
    invitation_text:
      "Email a cereal brand you like and ask if they'll print your name on every box.",
    category: "creative",
    difficulty: 3,
    modality: "email",
    ...staff,
  },
  {
    id: "builtin-century-table",
    title: "Table for the next century",
    invitation_text:
      "Call a restaurant between meals and ask if you can book a table for a hundred years from today.",
    category: "planning",
    difficulty: 4,
    modality: "phone",
    ...staff,
  },
  {
    id: "builtin-front-door",
    title: "The neighbor's front door",
    invitation_text:
      "Ask an adult neighbor you already know if you can paint their front door your favorite color.",
    category: "creative",
    difficulty: 4,
    modality: "in_person",
    ...peer,
  },
  {
    id: "builtin-museum-wall",
    title: "On the museum wall",
    invitation_text:
      "When a museum's front desk is quiet, ask if you can hang one of your drawings in a gallery today.",
    category: "creative",
    difficulty: 4,
    modality: "in_person",
    ...staff,
  },
  {
    id: "builtin-name-a-sandwich",
    title: "Sandwich of honor",
    invitation_text:
      "At a deli with nobody in line, ask if they'll rename a sandwich on the menu after you.",
    category: "creative",
    difficulty: 4,
    modality: "in_person",
    ...staff,
  },
  {
    id: "builtin-walk-on-part",
    title: "A walk-on part",
    invitation_text:
      "When a theater's box office is quiet, ask if you can have a walk-on part in tonight's show.",
    category: "creative",
    difficulty: 5,
    modality: "in_person",
    ...staff,
  },
  {
    id: "builtin-recipe-on-the-menu",
    title: "Tonight's special",
    invitation_text:
      "At a restaurant between meals, ask if they'll put your own recipe on tonight's menu.",
    category: "practical",
    difficulty: 5,
    modality: "in_person",
    ...staff,
  },
  {
    id: "builtin-window-display",
    title: "Name in the window",
    invitation_text:
      "When a shop is quiet, ask if they'll spell out your name in the window display.",
    category: "creative",
    difficulty: 5,
    modality: "in_person",
    ...staff,
  },
];

/** The first starter set: favors people usually grant. Migration 2 retires it. */
export const retiredAskIds = [
  "builtin-1",
  "builtin-2",
  "builtin-3",
  "builtin-4",
  "builtin-5",
  "builtin-6",
];
