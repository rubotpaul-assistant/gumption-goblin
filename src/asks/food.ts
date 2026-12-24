import type { AskText } from "./types";

/** Asks at places that sell food, for a moment when nobody is waiting. */
export const food: AskText[] = [
  {
    id: "builtin-bakery-batteries",
    title: "Batteries at the bakery",
    invitation_text:
      "When nobody is waiting at a bakery, ask if they sell batteries.",
    category: "practical",
    difficulty: 2,
    modality: "in_person",
  },
  {
    id: "builtin-burger-refill",
    title: "A burger refill",
    invitation_text:
      "After you finish a burger at a counter-service place, wait until nobody is in line and ask if burgers come with free refills.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-name-a-sandwich",
    title: "Sandwiches of honor",
    invitation_text:
      "At a deli with nobody in line, ask if they'll rename every sandwich on the menu after you.",
    category: "creative",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-recipe-on-the-menu",
    title: "Tonight's special",
    invitation_text:
      "At a restaurant between meals, ask if they'll put your own recipe on tonight's menu.",
    category: "practical",
    difficulty: 5,
    modality: "in_person",
  },
  {
    id: "builtin-never-melts",
    title: "Ice cream that lasts",
    invitation_text:
      "When nobody is waiting at an ice cream shop, ask if they have a flavor that never melts.",
    category: "practical",
    difficulty: 2,
    modality: "in_person",
  },
  {
    id: "builtin-untoast-the-bagel",
    title: "Untoast the bagel",
    invitation_text:
      "After you get a toasted bagel, wait until the counter is quiet and ask if they can untoast it.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-just-the-holes",
    title: "Just the holes",
    invitation_text:
      "At a cheese counter with nobody in line, ask if you can buy only the holes from the Swiss cheese.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-apples-and-the-tree",
    title: "Apples, tree included",
    invitation_text:
      "At a quiet farmers market stand, ask if the apple tree comes with the apples.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-ten-thousand-pieces",
    title: "Ten thousand pieces",
    invitation_text:
      "When a movie snack counter is quiet, ask if they'll count out exactly ten thousand pieces of popcorn for you.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-display-cake",
    title: "A slice of the display",
    invitation_text:
      "When nobody is waiting at a bakery, ask if you can have a slice of the wedding cake in the window.",
    category: "practical",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-chalkboard-to-go",
    title: "Chalkboard to go",
    invitation_text:
      "When a cafe is quiet, ask if you can take the big menu board home with you.",
    category: "practical",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-seconds-next-year",
    title: "Good until next year",
    invitation_text:
      "As you leave a quiet buffet, ask if today's visit also covers all of next year.",
    category: "planning",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-drive-the-truck",
    title: "Drive the taco truck",
    invitation_text:
      "When a taco truck has no line, ask if you can take the truck for a drive.",
    category: "practical",
    difficulty: 5,
    modality: "in_person",
  },
  {
    id: "builtin-cook-it-yourself",
    title: "Your turn at the stove",
    invitation_text:
      "At a restaurant between meals, ask if you can go into the kitchen and cook your own order.",
    category: "practical",
    difficulty: 5,
    modality: "in_person",
  },
  {
    id: "builtin-call-the-names",
    title: "Barista for a day",
    invitation_text:
      "When a coffee shop is quiet, ask if you can call out all the orders for the rest of the day.",
    category: "social",
    difficulty: 5,
    modality: "in_person",
  },
  {
    id: "builtin-hundred-foot-loaf",
    title: "A hundred-foot loaf",
    invitation_text:
      "When nobody is waiting at a bakery, ask if they'll bake you a loaf of bread a hundred feet long.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-face-the-sunset",
    title: "Face the sunset",
    invitation_text:
      "At a restaurant between meals, ask if they can turn the building so your table faces the sunset.",
    category: "planning",
    difficulty: 4,
    modality: "in_person",
  },
];
