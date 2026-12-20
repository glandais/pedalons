# Pédalons for AI assistants

Connect Claude, ChatGPT or another AI assistant to [Pédalons](https://www.pedalons.fr), the cycling team platform, and
talk to it about your rides, trips, routes and posts.

**En français : [Brancher un assistant IA](https://www.pedalons.fr/aide/assistants-ia).**

You need a Pédalons account. The assistant acts on your behalf and never has more rights than you do in each team.

## What you can ask

- "What am I riding this week, and what will the weather be?"
- "Find a gravel route of about 80 km in my team's routes."
- "Sign me up to the B group on Sunday."
- "Prepare a draft ride for Sunday, 80 km, starting and finishing at the same place."
- "Create the Wednesday ride for the next four weeks from our template, as drafts."

## Connect your assistant

### With the address (nothing to install)

If your assistant accepts remote MCP servers (Claude, ChatGPT and others), give it this address:

```text
https://mcp.pedalons.fr/mcp
```

Pédalons then opens and asks for your agreement. The [help page](https://www.pedalons.fr/help/ai-assistants) goes
through Claude and ChatGPT step by step. In Claude Code:

```
claude mcp add --transport http pedalons https://mcp.pedalons.fr/mcp
```

### With this package (on your computer)

For an assistant that launches its MCP servers itself. You need [Node.js](https://nodejs.org) 22 or later.

**Claude Desktop**: add this to `claude_desktop_config.json`, then restart Claude. Many other assistants take the same
block.

```json
{
  "mcpServers": {
    "pedalons": {
      "command": "npx",
      "args": ["-y", "@glandais/pedalons-mcp"]
    }
  }
}
```

**Claude Code**:

```
claude mcp add pedalons -- npx -y @glandais/pedalons-mcp
```

On your first request, your browser opens on Pédalons so you can sign in and give your agreement.

## Choose what the assistant may do

| Access | The assistant can |
|---|---|
| `read` | read your teams, rides, trips, posts, routes and the weather, without changing anything |
| `participate` | also sign you up, withdraw you and comment |
| `content` | also create and edit rides, trips and posts, and propose and save routes, where you organise |

Each level includes the ones above it. With this package, access starts at `read`; when a request needs more, your
browser opens again to ask you, and nothing changes if you refuse. To choose ahead:

```
npx @glandais/pedalons-mcp login --scope participate
```

## Good to know

- What the assistant reads goes to the company that runs it, including the names of the members you can see. Its own
  privacy rules apply.
- It has no tool to delete a ride, a trip, a route or a post, to send or download files, or to manage your account or
  a team.
- By editing a ride or a trip, it can remove one of its groups or stages, with the group's sign-ups. Read what it
  proposes before you accept.
- When it edits a ride, a trip or a post, what it leaves out stays as it is (places, leader, speed, routes, scheduled
  publication, attached files); only a group or a stage it leaves out is removed. It never sees the pictures and
  files themselves: an edit keeps them as long as the markdown still carries each picture's line
  `::asset{id="..."}`, and a picture whose line it drops is deleted. It cannot attach a new one.
- Every ride, trip, post, route and team it reads or writes comes with the address of its page on the website.
- The answers are trimmed to what an assistant needs (no maps, no thumbnails); a page of a list is capped so that it
  fits, and a very large trip may be too long to read: open it on the website.
- Publishing a ride, a trip or a post, or cancelling a ride or a trip, notifies members of the team. Ask for a draft, read it on Pédalons, then publish.
- It can save a new route, not edit an existing one. A saved route counts towards the team's monthly limit, if it has
  one.

## Remove the access

On Pédalons, in your profile, open **Devices and services**, then **Authorized applications**, and press **Withdraw
access**. With this package, you can also run:

```
npx @glandais/pedalons-mcp logout
```

## If something goes wrong

- **Am I signed in?** `npx @glandais/pedalons-mcp status` says who is signed in, and with which access.
- **The browser does not open.** Run `npx @glandais/pedalons-mcp login` in a terminal and open the address it prints,
  on the same computer.
- **The assistant cannot start the server.** Check that `node --version` says 22 or later.
- **Where is my sign-in kept?** In your system's keyring or, without one, in a file only your account can read (on
  Windows, a file of your user profile). `logout` erases it.

## More

Options, hosting, development and security: [DEVELOPMENT.md](https://github.com/glandais/pedalons/blob/develop/mcp/DEVELOPMENT.md).

License: PolyForm Noncommercial 1.0.0.
