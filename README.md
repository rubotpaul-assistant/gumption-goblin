# Gumption Goblin

Get used to hearing “no,” one harmless request at a time. Gumption Goblin draws
an ask that will almost surely be turned down, lets you skip it, and keeps a
record of what happened when you tried. The “no” is the practice.

## Try a draw

Open the browser and choose **Draw a safe prompt**. You might be invited to
ask whether burgers come with free refills. Rate your nervousness, ask once,
stay for the answer and say thanks. Then rate your nervousness again and record
the response. If someone surprises you with a “yes,” take it or let them off the
hook. Either one counts.

Your history keeps the wording you actually tried, even if you edit the prompt
later. Use the local API or an MCP client to add your own prompts and choose the
kinds of contact you're comfortable with. To leave out asks of people at work,
add `asks_staff` to your excluded safety flags.

From an MCP client, ask to see your dashboard. It shows your streak, your next
ask, how many easy, medium and hard asks you've tried and what happened with the
latest ones, without your notes or ratings.

The dashboard page can also open the past year of asks with your nervousness
ratings, but not your notes. `gumption_show_history` returns it, marked for the
page alone so that chat apps keep it out of the assistant's tools.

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
