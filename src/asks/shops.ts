import type { AskText } from "./types";

/** Asks at shops and service counters, for a moment when nobody is waiting. */
export const shops: AskText[] = [
  {
    id: "builtin-half-a-stamp",
    title: "Half a stamp",
    invitation_text:
      "When a post office counter is quiet, ask if you can buy half a stamp.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-window-display",
    title: "Name in the window",
    invitation_text:
      "When a shop is quiet, ask if they'll spell out your name in the window display.",
    category: "creative",
    difficulty: 5,
    modality: "in_person",
  },
  {
    id: "builtin-two-saturdays",
    title: "Two Saturdays a week",
    invitation_text:
      "When a stationery shop is quiet, ask if they sell a calendar with two Saturdays in every week.",
    category: "planning",
    difficulty: 2,
    modality: "in_person",
  },
  {
    id: "builtin-living-room-souvenir",
    title: "Greetings from my couch",
    invitation_text:
      "When a souvenir shop is quiet, ask if they sell souvenirs of your own living room.",
    category: "practical",
    difficulty: 2,
    modality: "in_person",
  },
  {
    id: "builtin-tomatoes-by-tomorrow",
    title: "Tomatoes by tomorrow",
    invitation_text:
      "When a garden center is quiet, ask if they sell seeds that will be tomatoes by tomorrow.",
    category: "practical",
    difficulty: 2,
    modality: "in_person",
  },
  {
    id: "builtin-swap-a-finished-book",
    title: "All read, swap please",
    invitation_text:
      "At a shop that sells only new books, wait for a quiet moment and ask if you can trade a book you've finished for a brand-new one.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-arrive-yesterday",
    title: "Arrives yesterday",
    invitation_text:
      "When a post office counter is quiet, ask if a letter you mail today can arrive yesterday.",
    category: "planning",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-back-in-a-year",
    title: "Back in a year",
    invitation_text:
      "When a flower shop is quiet, ask if you can return a bouquet a year after you buy it.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-plaid-paint",
    title: "One can of plaid",
    invitation_text:
      "When a paint counter is quiet, ask if they can mix you a can of plaid paint.",
    category: "creative",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-goldfish-weekend",
    title: "Weekend goldfish",
    invitation_text:
      "When a pet store is quiet, ask if they rent out goldfish for the weekend.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-growing-candle",
    title: "The growing candle",
    invitation_text:
      "When a candle shop is quiet, ask if they have a candle that gets taller as it burns.",
    category: "creative",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-photos-from-next-week",
    title: "Photos from next week",
    invitation_text:
      "When a photo counter is quiet, ask if they can print the pictures today that you won't take until next week.",
    category: "creative",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-extra-hour",
    title: "A 25-hour watch",
    invitation_text:
      "When a watch repair counter is quiet, ask if they can add an extra hour to your day.",
    category: "planning",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-frame-a-whistle",
    title: "Frame this whistle",
    invitation_text:
      "When a framing shop is quiet, ask if they can frame a tune you whistle.",
    category: "creative",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-drawings-inside",
    title: "Drawings included",
    invitation_text:
      "When an art supply store is quiet, ask if the pencils come with the drawings already in them.",
    category: "creative",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-every-screen",
    title: "On every screen",
    invitation_text:
      "When an electronics store is quiet, ask if they'll play your favorite movie on every TV, from start to finish.",
    category: "creative",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-cart-for-the-week",
    title: "Cart for the week",
    invitation_text:
      "When a grocery store's service desk is quiet, ask if you can take a shopping cart home for the week.",
    category: "practical",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-one-song-all-day",
    title: "One song, all day",
    invitation_text:
      "When a shop is quiet, ask if they'll play your favorite song on repeat until they close.",
    category: "creative",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-every-balloon",
    title: "Every balloon",
    invitation_text:
      "When a party store is quiet, ask if they'll blow up every balloon in the shop so you can pick one.",
    category: "creative",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-flip-the-escalator",
    title: "Flip the escalator",
    invitation_text:
      "When a department store's service desk is quiet, ask if they'll make the up escalator go down for you.",
    category: "practical",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-showroom-dinner",
    title: "Dinner in the showroom",
    invitation_text:
      "When a furniture store is quiet, ask if you can host a dinner party in the showroom tonight.",
    category: "planning",
    difficulty: 5,
    modality: "in_person",
  },
  {
    id: "builtin-every-drum",
    title: "Every drum, one night",
    invitation_text:
      "When a music store is quiet, ask if you can borrow every drum in the store for the night.",
    category: "creative",
    difficulty: 5,
    modality: "in_person",
  },
  {
    id: "builtin-bike-for-a-joke",
    title: "A bike for a joke",
    invitation_text:
      "When a bike shop is quiet, ask if they'll trade you a new bike for a really good joke.",
    category: "practical",
    difficulty: 5,
    modality: "in_person",
  },
  {
    id: "builtin-mannequin-guest",
    title: "A quiet dinner guest",
    invitation_text:
      "When a clothing store is quiet, ask if a mannequin can come to your dinner party.",
    category: "social",
    difficulty: 5,
    modality: "in_person",
  },
  {
    id: "builtin-lane-with-your-name",
    title: "A lane of your own",
    invitation_text:
      "When a grocery store's service desk is quiet, ask if one checkout lane can be only for you from now on.",
    category: "practical",
    difficulty: 5,
    modality: "in_person",
  },
  {
    id: "builtin-flying-rug",
    title: "Test flight",
    invitation_text: "When a rug store is quiet, ask if any of the rugs fly.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-shoes-that-know",
    title: "Shoes that know the way",
    invitation_text:
      "When a shoe store is quiet, ask if they have shoes that already know the way to your house.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-just-a-seven",
    title: "Just a seven",
    invitation_text:
      "When a phone store is quiet, ask if your whole phone number can be the number 7.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-train-in-every-aisle",
    title: "Tracks in every aisle",
    invitation_text:
      "When a toy store is quiet, ask if they'll run a train track down every aisle for you.",
    category: "creative",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-shelves-by-your-list",
    title: "Shelves by your list",
    invitation_text:
      "When a grocery store's service desk is quiet, ask if they'll rearrange the whole store in the order of your shopping list.",
    category: "practical",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-nap-hour",
    title: "Everybody naps",
    invitation_text:
      "When a mattress store is quiet, ask if they'll lock up for an hour so everyone who works there can nap.",
    category: "planning",
    difficulty: 5,
    modality: "in_person",
  },
];
