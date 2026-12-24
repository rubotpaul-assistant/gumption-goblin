import type { AskText } from "./types";

/** Asks at museums, theaters, parks and other places people go for fun. */
export const outings: AskText[] = [
  {
    id: "builtin-play-it-again",
    title: "Play it again",
    invitation_text:
      "After a movie, when nobody is waiting at the counter, ask if the theater will start it over right now, just for you, for free.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-museum-wall",
    title: "On the museum wall",
    invitation_text:
      "When a museum's front desk is quiet, ask if you can hang one of your drawings in a gallery today.",
    category: "creative",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-walk-on-part",
    title: "A walk-on part",
    invitation_text:
      "When a theater's box office is quiet, ask if you can have a walk-on part in tonight's show.",
    category: "creative",
    difficulty: 5,
    modality: "in_person",
  },
  {
    id: "builtin-sense-of-direction",
    title: "Lost: one sense",
    invitation_text:
      "At a quiet lost and found desk, ask if anyone has turned in your sense of direction.",
    category: "practical",
    difficulty: 2,
    modality: "in_person",
  },
  {
    id: "builtin-train-overseas",
    title: "A train across the sea",
    invitation_text:
      "When a train station's ticket window is quiet, ask if they have a direct train to a city across the ocean.",
    category: "planning",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-undiscovered-map",
    title: "Nobody's found it yet",
    invitation_text:
      "When a visitor center is quiet, ask if they have a map of the places nobody has discovered yet.",
    category: "creative",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-downhill-both-ways",
    title: "Downhill both ways",
    invitation_text:
      "When a park's information desk is quiet, ask if they have a loop trail that's downhill the whole way.",
    category: "planning",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-pins-closer",
    title: "Bring the pins closer",
    invitation_text:
      "When a bowling alley's front desk is quiet, ask if they can move the pins halfway up the lane.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-last-ten-minutes",
    title: "Only the ending",
    invitation_text:
      "When a movie theater's ticket counter is quiet, ask if they sell tickets for just the last ten minutes.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-answers-first",
    title: "Answers first, please",
    invitation_text:
      "When an escape room's front desk is quiet, ask if you can have all the answers before you book.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-same-golf-ball",
    title: "That exact ball",
    invitation_text:
      "When a driving range's counter is quiet, ask if someone can bring back the exact ball you just hit.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-rent-a-submarine",
    title: "One submarine, please",
    invitation_text:
      "At a quiet boat rental stand, ask if you can rent a submarine.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-turn-the-dinosaur",
    title: "Turn the dinosaur",
    invitation_text:
      "When a museum's information desk is quiet, ask if they'll turn the biggest dinosaur to face the other way.",
    category: "creative",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-blue-books-together",
    title: "All the blue books",
    invitation_text:
      "When a library desk is quiet, ask if they'll shelve every blue book together from now on.",
    category: "creative",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-lobby-bell",
    title: "Keeper of the bell",
    invitation_text:
      "When a hotel's front desk is quiet, ask if you can be in charge of the bell for the rest of the day.",
    category: "social",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-tour-in-reverse",
    title: "The tour in reverse",
    invitation_text:
      "When a boat tour's ticket booth is quiet, ask if today's tour can run backward, end to start.",
    category: "planning",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-how-its-done",
    title: "How it's done",
    invitation_text:
      "After a magic show, when the crowd has gone, ask the magician if they'll explain every trick.",
    category: "creative",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-wrong-answers-count",
    title: "Wrong but close",
    invitation_text:
      "Between rounds at a trivia night, ask the host if your wrong answers can count as right.",
    category: "social",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-sign-for-the-author",
    title: "Your name on their book",
    invitation_text:
      "After a book signing, when the line is gone, ask the author if you can sign the rest of the books.",
    category: "creative",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-clean-scoreboard",
    title: "A brand-new record",
    invitation_text:
      "When a mini golf counter is quiet, ask if they'll erase the course record so yours can be the best.",
    category: "practical",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-every-pitch",
    title: "Every pitch",
    invitation_text:
      "At a ballpark well before the game, ask at the guest services desk if you can throw every pitch in today's game.",
    category: "creative",
    difficulty: 5,
    modality: "in_person",
  },
  {
    id: "builtin-every-open-mic-slot",
    title: "The whole open mic",
    invitation_text:
      "Before an open mic starts, ask the host if you can have every slot tonight.",
    category: "creative",
    difficulty: 5,
    modality: "in_person",
  },
  {
    id: "builtin-teach-the-class",
    title: "Guest teacher",
    invitation_text:
      "After a cooking class, ask the teacher if you can teach the next one instead of them.",
    category: "creative",
    difficulty: 5,
    modality: "in_person",
  },
  {
    id: "builtin-snack-breaks",
    title: "Pause for snacks",
    invitation_text:
      "When a movie theater's ticket counter is quiet, ask if they'll pause the movie every time you need a snack.",
    category: "practical",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-name-every-fish",
    title: "Name every fish",
    invitation_text:
      "When an aquarium's information desk is quiet, ask if they can tell you the first name of every fish.",
    category: "creative",
    difficulty: 3,
    modality: "in_person",
  },
  {
    id: "builtin-longer-afternoon",
    title: "A longer afternoon",
    invitation_text:
      "When a visitor center is quiet, ask if the town clock can run slower so the afternoon lasts longer.",
    category: "planning",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-stop-at-the-top",
    title: "Stop at the top",
    invitation_text:
      "When a Ferris wheel has no line, ask if it can stop with you at the top until sunset.",
    category: "planning",
    difficulty: 4,
    modality: "in_person",
  },
  {
    id: "builtin-move-in-today",
    title: "Move in today",
    invitation_text:
      "After a tour of a historic house, when the guide is free, ask if you can move in.",
    category: "practical",
    difficulty: 5,
    modality: "in_person",
  },
  {
    id: "builtin-wax-figure-for-a-week",
    title: "Wax figure for a week",
    invitation_text:
      "When a wax museum's front desk is quiet, ask if you can stand in as one of the figures for a week.",
    category: "creative",
    difficulty: 5,
    modality: "in_person",
  },
];
