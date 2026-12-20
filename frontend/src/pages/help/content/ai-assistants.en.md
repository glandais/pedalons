An AI assistant such as Claude or ChatGPT can read your rides, trips, posts and routes. If you let it, it can also sign you up, comment, or prepare a ride with its routes. Just talk to it: "What am I riding this week?", "Prepare a ride on Sunday, 80 km, starting and finishing at the same place".

It acts on your behalf and never has more rights than you do in each team.

## The address to give the assistant

```text
{{mcpUrl}}
```

There is nothing to install: the assistant connects to this address, and you give your agreement on Pédalons. Depending on the assistant, adding a server of this kind may take a subscription or a particular setting.

## Connect Claude

1. In Claude's settings, open the connectors page and add a custom connector.
2. Give it a name, for example "Pédalons", and paste the address above.
3. Start the connection. Pédalons opens and asks for your agreement.

## Connect ChatGPT

1. In ChatGPT, open the plugins page and add a custom MCP server.
2. Give it a name, paste the address above and choose OAuth for the authentication.
3. Open the advanced OAuth settings. In the default scopes, write what the assistant may do:
   - to read only: `openid profile read`
   - to take part as well: `openid profile read participate`
   - to organise as well: `openid profile read participate content`
4. Leave the other settings as they are, create the plugin, then connect it.

To change these scopes later, delete the plugin and add it again.

## Give your agreement

Pédalons shows the screen **Authorize this application?** with the list of what the assistant asks for:

- **Read your teams**: read what you can read, without changing anything;
- **Take part on your behalf**: sign you up, withdraw you, comment;
- **Organise on your behalf**: create and edit rides, trips, routes and posts, where you organise.

Check that the application describes itself on your assistant's own site, for example `claude.ai` or `chatgpt.com`: Pédalons does not verify these applications. Then choose **Authorize** or **Deny**. This screen comes back at each connection.

![The « Authorize this application? » screen opened by Claude, with the three accesses it asks for](ai-assistants-consent)

## What to know

- What the assistant reads goes to the company that runs it, including the names of the members you can see and your comments. Its own privacy rules apply.
- The assistant cannot delete a ride, a trip, a route or a post. But by editing a ride or a trip, it can remove one of its groups or stages, and the group's sign-ups with it.
- Publishing a ride, a trip or a post, or cancelling a ride or a trip, notifies members of the team. Ask for a draft, read it on Pédalons, then publish.
- A saved route counts towards the team's monthly limit, if it has one. Delete on the website those you do not use.
- An assistant can be wrong: check the dates, the places and the routes.

## Remove the access

In your profile, open **Devices and services**, then **Authorized applications**. Press **Withdraw access** next to the assistant's name: the access stops at once. Data already read stays with the company that runs it. It works like any external application: see [external applications](/help/external-applications).
