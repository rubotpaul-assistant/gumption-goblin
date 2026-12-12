# Gumption Goblin

Practice asking for things, one low-stakes request at a time. Gumption Goblin
draws a prompt that fits your preferences, lets you skip it, and keeps a record
of what happened when you tried. A perfectly polite “no” is still an attempt.

## Try a draw

Open the browser and choose **Draw a safe prompt**. You might be invited to
ask a friend for a book recommendation. Rate your nervousness before and after,
then record the response. Your history keeps the wording you actually tried,
even if you edit the prompt later. Use the local API or an MCP client to add
your own prompts and choose the kinds of contact you're comfortable with.

## Run locally

From the repository root with Node.js and npm installed:

```sh
npm ci
npm run build
npm start
```

Open <http://127.0.0.1:3210>. To use the same prompt collection from an agent,
configure its Model Context Protocol (MCP) client to launch
`node dist/index.js --mcp` from the repository root.

The local browser and MCP server share a SQLite database. Set
`GUMPTION_DATA_DIR` to choose its directory. Local exports are files you
control. In Workshop, each signed-in tester has a separate store, exports
return the records directly, and reminder schedules are checked during visits.
See the [design decisions](docs/decisions.md) for the local data and reminder rules.
