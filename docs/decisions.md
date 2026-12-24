# Decisions

- Single-user and local-first: HTTP binds to `127.0.0.1`; MCP uses stdio.
- SQLite lives under `GUMPTION_DATA_DIR` (default OS application-data directory). HTTP, MCP, UI, and reminders share one service and database.
- Sensitive text is never logged or placed in URLs. SQLite is not claimed to be encrypted at rest.
- UUIDs are stable opaque IDs. Instants are UTC ISO strings; user timezone is retained separately.
- Browser mutations require a same-origin `Origin`; non-browser clients may omit it.
- Reminders are in-app only and require the application to be running.
- Exports are ordinary local files outside application control after creation; deletion cannot recall copied exports or external backups.

## Starter asks

The built-in asks live in `src/asks.ts`. They are there to make rejection feel ordinary, so “no” is the expected answer. The approach borrows from rejection practice such as [Jia Jiang's 100 days](https://www.npr.org/transcripts/532820561) and from [social mishap exposures](https://pmc.ncbi.nlm.nih.gov/articles/PMC4238930) in cognitive behavioral therapy. This is a practice tool and not treatment.

A built-in ask has to meet all of these:

- It gets a “no” almost every time, because of what is asked for and not because the ask is rude.
- It takes seconds to answer. An ask of someone at work names a quiet moment and carries the `asks_staff` flag, which anyone can exclude.
- It is made once, then thanks, whatever the answer. Nobody is persuaded, followed or cornered.
- It is for adults, in public places or with people already known.
- It leaves out bodies, romance, money, rank at work and private details, and can't be taken for a threat, a theft or a scam.
- It is true. The person asking says nothing false.

Difficulty from 1 to 5 is how exposed the ask feels, from a text to a friend to an odd request at a counter. It doesn't measure the odds of a “yes.”

Migration 2 archives the first starter set, which held favors people usually grant. It runs once per database and skips any of those asks the person had edited or archived. An untouched ask that was drawn but not yet rated is marked skipped with the reason `ask_retired`. Custom asks, attempts and preferences aren't changed, and an archived ask can be made active again.
