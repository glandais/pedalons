An AI assistant (Claude Desktop, Claude Code or another MCP-compatible client) can read your rides, trips, posts and routes and, if you let it, take part in them or create them. It acts on your behalf, with your rights: never more than you have in each team. It does not manage your account, your devices, your invitations or the members' roles. It has no tool to delete a ride, a trip, a route or a post. However, editing a ride or a trip can remove one of its groups or stages (and the group's sign-ups), and the assistant can cancel a ride, which warns the people who signed up: read what it proposes before you accept.

## Connect the local package

You need Node 22 or later on your computer. In your assistant's configuration, add this server:

```json
{ "mcpServers": { "pedalons": { "command": "npx", "args": ["-y", "@glandais/pedalons-mcp"] } } }
```

On the first request, your browser opens on Pédalons so you can sign in. To do it ahead, type `npx @glandais/pedalons-mcp login` in a terminal.

## Choose what the assistant may do

By default, access is read-only. To let it take part (join or leave a ride, comment), type `npx @glandais/pedalons-mcp login --scope participate`. To let it also create and edit rides, trips and posts, type `login --scope content`. Each level includes the previous ones. The assistant only publishes, cancels or comments when you ask it to.

## The consent screen

Pédalons shows the **Authorize this application?** screen for « Pédalons MCP », with what the assistant asks for. This screen comes back at every sign-in: your agreement is not remembered. Read it, then accept or choose **Deny**.

<!-- capture: ai-assistants-consent — the « Authorize this application? » screen of « Pédalons MCP » -->

## Remove the access

In your profile, open **Devices and services**, then **Authorized applications**, and tap **Withdraw access** next to « Pédalons MCP ». On your computer, `npx @glandais/pedalons-mcp logout` revokes the access and erases the stored token. The principle is the same as for any external application: see the page on [external applications](/help/external-applications).
