# @glandais/pedalons-mcp

MCP server for [Pedalons](https://pedalons.fr), the cycling team platform: read rides, trips, posts and routes
of the teams you belong to from an AI assistant. It holds no data: each tool call is one call to the Pedalons API,
with your own sign-in.

State: lots 1 to 4 of the plan in `docs/plans/2026-12-20-serveur-mcp.md` (ledger `MCP-1` to `MCP-4`): 18 read
tools, 8 `participate` tools (join, leave, comment) and 13 `content` tools (rides, trips, posts, generator
proposals), over stdio and over HTTP (`serve`). In stdio only the tools covered by the granted scope are listed.
Creating or editing a route is not possible yet (the generator only proposes). The six skills (`skills/`) are served by the `io.modelcontextprotocol/skills` extension over stdio and HTTP.

## Use

```json
{ "mcpServers": { "pedalons": { "command": "npx", "args": ["-y", "@glandais/pedalons-mcp"] } } }
```

The first tool call opens your browser to sign in (Pedalons MCP asks for your consent each time). To do it ahead:

```
npx @glandais/pedalons-mcp login            # read access (default)
npx @glandais/pedalons-mcp login --scope participate
npx @glandais/pedalons-mcp status           # who, which scope, where the token is kept
npx @glandais/pedalons-mcp logout           # revoke and forget
```

Scopes are a ladder: `read` < `participate` < `content`; asking for one grants the ones below.

## Remote endpoint: `pedalons-mcp serve`

A stateless Streamable HTTP server (specifications `2026-07-28` and `2025-11-25`) for clients that connect
to a URL instead of launching a process. It stores nothing: every request carries a bearer token, which is
verified (RS256, `typ` `at+jwt`, `iss`, and `aud` containing `PEDALONS_MCP_RESOURCE` to the byte) against the
keys of the instance, then forwarded to the Pedalons API as that same token (the audience names both the API
and this server, so the person's own rights apply, nothing more).

- `POST <resource path>` (`/mcp`): the protocol. `401` with `WWW-Authenticate: Bearer resource_metadata=...`
  without a valid token; `403 insufficient_scope` naming the full scope set when a tool needs more than the
  token holds (every tool is listed, so a client can ask for more).
- `GET /.well-known/oauth-protected-resource[/mcp]`: RFC 9728 metadata, pointing at the instance as the
  authorization server. `GET /healthz`: `{"status":"ok"}`.
- An API `401` in the middle of a call cannot become an HTTP `401` (the response is under way): the tool
  answers that access was revoked.

| Variable | Meaning |
|---|---|
| `PEDALONS_URL` | the instance (issuer), required |
| `PEDALONS_MCP_RESOURCE` | this endpoint's URL, `https://mcp.pedalons.fr/mcp`; must equal an entry of the instance's `PEDALONS_OAUTH_RESOURCES` |
| `PORT`, `HOST` | `8080`, `0.0.0.0` |
| `MCP_CORS_ORIGINS` | `*` (default, bearer only, no cookie) or a comma-separated list |
| `MCP_MAX_BODY_BYTES` | request bodies over this size (default 1048576) are refused with 413 |
| `MCP_API_TIMEOUT_MS` | overrides the per-tool timeout towards the API |
| `PEDALONS_API_URL` | optional internal address of the API; `Host` and `X-Forwarded-Host` stay those of `PEDALONS_URL` |

The journal (stdout, one JSON line per request) carries method, path, status, duration, MCP method, tool name,
API status and error code, protocol era and `client_id`: never a token, a person's id or an argument.

## Where the token lives

The refresh token goes to the system keyring (`@napi-rs/keyring`). Without one (Linux without a Secret Service,
a container, CI) it goes to `credentials.json`, mode 0600 in a 0700 directory (`~/.config/pedalons-mcp`,
`~/Library/Application Support/pedalons-mcp`, `%APPDATA%\pedalons-mcp`; the permissions have no effect on
Windows). The access token stays in memory.

## Environment

| Variable | Meaning |
|---|---|
| `PEDALONS_URL` | instance, default `https://pedalons.fr` (http only for localhost) |
| `PEDALONS_MCP_NO_BROWSER=1` | print the sign-in URL, do not open it |
| `PEDALONS_MCP_NO_KEYRING=1` | always use the file |
| `PEDALONS_MCP_CONFIG_DIR` | where `credentials.json` goes |
| `MCP_MAX_RESULT_CHARS` | tool answers over this size (default 60000) are refused with a hint |
| `MCP_LOG_LEVEL` | `error`, `info` (default), `debug`; logs go to stderr, never tokens or arguments |

## Tools

Listed in `tools.yaml` (the allow-list: operation, name, description, what to hide or prune). The table
`src/generated/tools.ts` is generated from it and from `contracts/openapi.json`; an operation whose
`x-oauth-scope` is not `read`, `participate` or `content` is refused.

## Development

```
pnpm install
pnpm generate     # orval (zod schemas) + scripts/generate-mcp-tools.mjs
pnpm check        # install, generate, format, lint, typecheck, build, test
```

Generated files are committed; CI fails on a stale table.
