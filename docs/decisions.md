# Decisions

- Single-user and local-first: HTTP binds to `127.0.0.1`; MCP uses stdio.
- SQLite lives under `GUMPTION_DATA_DIR` (default OS application-data directory). HTTP, MCP, UI, and reminders share one service and database.
- Sensitive text is never logged or placed in URLs. SQLite is not claimed to be encrypted at rest.
- UUIDs are stable opaque IDs. Instants are UTC ISO strings; user timezone is retained separately.
- Browser mutations require a same-origin `Origin`; non-browser clients may omit it.
- Reminders are in-app only and require the application to be running.
- Exports are ordinary local files outside application control after creation; deletion cannot recall copied exports or external backups.
