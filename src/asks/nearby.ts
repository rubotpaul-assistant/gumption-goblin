import type { AskText } from "./types";

/** Asks of neighbors, club members and other adults nearby who are not at work. */
export const nearby: AskText[] = [
  {
    id: "builtin-stick-of-gum",
    title: "A stick of gum",
    invitation_text:
      "In a busy public place, ask an adult who isn't chewing gum if they have a stick of gum to spare.",
    category: "social",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-front-door",
    title: "The neighbor's front door",
    invitation_text:
      "Ask an adult neighbor you already know if you can paint their front door your favorite color.",
    category: "creative",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-lucky-house-number",
    title: "A luckier number",
    invitation_text:
      "Text an adult neighbor you know and ask if they'll change their house number to your lucky number.",
    category: "practical",
    difficulty: 3,
    modality: "text",
  },
  {
    id: "builtin-mow-your-initials",
    title: "Initials in the lawn",
    invitation_text:
      "Ask an adult neighbor you already know if they'll mow your initials into their front lawn every week, all summer.",
    category: "creative",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-whole-meeting-whispers",
    title: "Whispers only",
    invitation_text:
      "At a club you belong to, ask if every meeting this year can be held in whispers.",
    category: "social",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-last-pages-only",
    title: "Last pages only",
    invitation_text:
      "At a book club, ask if the group will read only the last page of every book from now on.",
    category: "planning",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-skip-to-the-win",
    title: "Skip to the win",
    invitation_text:
      "Before a friendly game with other adults, ask the other team if you can all skip the game and just say yours won.",
    category: "social",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-oak-in-the-plot",
    title: "Room for an oak",
    invitation_text:
      "At a community garden, ask an adult gardener if you can plant an oak tree in the middle of their plot.",
    category: "practical",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-winning-side",
    title: "Take the winning side",
    invitation_text:
      "When adults are playing chess in a park, wait for a pause and ask the one who's ahead if you can take over from here.",
    category: "social",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-every-street",
    title: "Every street on Earth",
    invitation_text:
      "In a busy park, wait until an adult who's sketching takes a break and ask if they'll draw you a map of the world with every street on it.",
    category: "creative",
    difficulty: 5,
    modality: "in_person",
  },
  {
    id: "builtin-trade-tables",
    title: "Musical tables",
    invitation_text:
      "In a busy cafe, ask an adult at the next table if they'd like to trade tables with you every ten minutes.",
    category: "social",
    difficulty: 5,
    modality: "in_person",
  },
  {
    id: "builtin-all-queens",
    title: "All queens",
    invitation_text:
      "At a chess club, ask an adult opponent if all of your pieces can be queens.",
    category: "social",
    difficulty: 4,
    modality: "in_person",
  },
];
