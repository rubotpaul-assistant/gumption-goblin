# Gumption Goblin acceptance

Baseline on 2026-12-08: `./scripts/check-all.sh` passed on scaffold commit `e71aee2`.

- [x] SQLite migrations and restart persistence
- [x] Prompt/preferences CRUD and immutable draw snapshots
- [x] Safe draw, recent-history fallback, skip, rating, and atomic completion
- [x] Attempt history CRUD and progress calculations
- [x] Functional accessible UI and HTTP/MCP service parity
- [x] Persisted reminder schedules, inbox, quiet hours, DST, and retry safety
- [x] JSON/CSV export and confirmed full deletion
- [x] Idempotent writes, strict validation, pagination, origin protection
- [x] SDK-client MCP discovery/call tests and Playwright UI workflow
- [x] `./scripts/check-all.sh`, `npm run build`, and `npm run test:e2e` pass

Final local results on 2026-12-08: `./scripts/check-all.sh` passed with 26 tests
and the configured coverage thresholds; `npm run build` passed; the Playwright
workflow passed with 1 test after loading the host's missing Chromium shared
libraries from a temporary, non-root Ubuntu package bundle.

## Workshop audit, December 12, 2026

The practice workflow was exercised in Chromium at 1280×800 and 375×812, using keyboard input, an interrupted skip, rating validation, completion, reload, and a real JSON download. The tests in `tests/e2e/app.spec.ts` cover both viewports. Set `CHROMIUM_PATH` to use an existing Chromium executable.

The hosted connector exposes 22 tools. Its reminder inbox is readable with the product read grant. Prompt creation and attempt completion support retry keys. A matching retry returns the existing record, changed input produces a conflict, and a deleted attempt stays deleted. Local HTTP clients can use the `Idempotency-Key` header for the same two operations. The SQLite database stores the receipt and mutation together.

The local browser covers drawing, skipping, ratings, history, reminder invitations and JSON export. The HTTP and MCP interfaces also provide prompt management, preferences, schedules, corrections and confirmed deletion. The hosted connector evaluates reminders during requests. Local API clients can export CSV bundles. Hosted clients receive JSON.

The audit and regression work is tracked in [#5](https://github.com/rubotpaul-assistant/gumption-goblin/issues/5), [#6](https://github.com/rubotpaul-assistant/gumption-goblin/issues/6), [#7](https://github.com/rubotpaul-assistant/gumption-goblin/issues/7), and [#8](https://github.com/rubotpaul-assistant/gumption-goblin/issues/8).
