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
