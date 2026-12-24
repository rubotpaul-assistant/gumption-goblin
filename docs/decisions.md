# Decisions

- Single-user and local-first: HTTP binds to `127.0.0.1`; MCP uses stdio.
- SQLite lives under `GUMPTION_DATA_DIR` (default OS application-data directory). HTTP, MCP, UI, and reminders share one service and database.
- Sensitive text is never logged or placed in URLs. SQLite is not claimed to be encrypted at rest.
- UUIDs are stable opaque IDs. Instants are UTC ISO strings; user timezone is retained separately.
- Browser mutations require a same-origin `Origin`; non-browser clients may omit it.
- Reminders are in-app only and require the application to be running.
- Exports are ordinary local files outside application control after creation; deletion cannot recall copied exports or external backups.

## Starter asks

The built-in asks live in `src/starter-asks/`, one file per setting, and there are at least 150. They are there to make rejection feel ordinary, so “no” is the expected answer. The approach borrows from rejection practice such as [Jia Jiang's 100 days](https://www.npr.org/transcripts/532820561) and from [social mishap exposures](https://pmc.ncbi.nlm.nih.gov/articles/PMC4238930) in cognitive behavioral therapy. This is a practice tool and not treatment.

A built-in ask has to meet all of these:

- It gets a “no” almost every time, because of what is asked for and not because the ask is rude.
- It takes seconds to answer. An ask of someone at work carries the `asks_staff` flag, which anyone can exclude. In person or by phone, it also names a quiet moment.
- It is made once, then thanks, whatever the answer. Nobody is persuaded, followed or cornered.
- It is for adults, in public places or with people already known.
- It leaves out bodies, romance, money, rank at work and private details, and can't be taken for a threat, a theft or a scam.
- It is true. The person asking says nothing false.
- It is its own idea. A test fails when two asks share too many words, and a second reader checks for the same joke told twice.

Difficulty from 1 to 5 is how exposed the ask feels, from a text to a friend to an odd request at a counter. It doesn't measure the odds of a “yes.”

Each time a database opens, any built-in ask its owner has never edited or archived is brought in line with the current set: new asks are added, new wording is copied in, and an ask that left the set is archived. If an archived ask had been drawn but not yet rated, that draw is marked skipped with the reason `ask_retired`. Custom asks, edited asks, attempts and preferences aren't changed, and an archived ask can be made active again.

An ask doesn't come back until at least ten draws, or half of the asks that fit the person's filters, have gone by. When all of them are that recent, the one drawn longest ago comes up. The MCP list tool returns prompts in pages of 50 so that an app doesn't have to read the whole set at once.
