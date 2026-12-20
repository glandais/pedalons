import { McpServer } from '@modelcontextprotocol/server'
import { TOOLS } from './generated/tools.js'
import type { SkillCatalog } from './skills.js'
import { VERSION } from './version.js'
import { invokeTool, type InvokeContext } from './tools/invoke.js'
import { wwwAuthenticate } from './http/challenge.js'
import { allows, challengeFor, stepsUpByToolResult } from './tools/scopes.js'
import type { ToolDefinition } from './tools/types.js'

export interface ServerOptions {
  invoke: InvokeContext
  /**
   * stdio: the scope string the person granted, the tools it does not cover are not listed.
   * HTTP: leave it out, every tool is listed and a call the token does not cover is challenged
   * (403 insufficient_scope), which is how a client learns it can ask for more.
   */
  grantedScope?: string
  tools?: readonly ToolDefinition[]
  /**
   * stdio: subscribes to scope changes (a sign-in accepted while the server runs). The tools the new
   * scope covers are registered on the live server, which tells the client its list changed.
   */
  onScopeChange?: (listener: (scope: string) => void) => void
  /** Served by the io.modelcontextprotocol/skills extension; skills ask for no scope. */
  skills?: SkillCatalog
}

/** The tools a granted scope covers (the ladder is closed upwards). */
export function toolsFor(
  grantedScope: string | undefined,
  tools: readonly ToolDefinition[] = TOOLS
): ToolDefinition[] {
  return grantedScope === undefined
    ? [...tools]
    : tools.filter((tool) => allows(grantedScope, tool.scope))
}

export function createServer(options: ServerOptions): McpServer {
  const server = new McpServer(
    { name: 'pedalons', title: 'Pedalons', version: VERSION },
    options.skills ? { extensions: [options.skills] } : undefined
  )
  const registered = new Set<string>()
  const register = (scope: string | undefined) => {
    for (const tool of toolsFor(scope, options.tools)) {
      if (registered.has(tool.name)) continue
      registered.add(tool.name)
      server.registerTool(
        tool.name,
        {
          title: tool.title,
          description: tool.description,
          inputSchema: tool.inputSchema,
          annotations: tool.annotations,
          // Only when the request carries a verified token (HTTP); stdio never has one.
          scopeChallenge: ({ authInfo }) =>
            stepsUpByToolResult(authInfo?.clientId)
              ? undefined
              : challengeFor(tool.scope, authInfo?.scopes),
          // What ChatGPT reads to know the scopes of each tool; other clients ignore it.
          _meta: {
            securitySchemes: [
              { type: 'oauth2', scopes: challengeFor(tool.scope, [])?.scopes ?? [] },
            ],
          },
        },
        async (args: Record<string, unknown>, ctx) => {
          // The clients the 403 was withheld from: the call must stop here, before the API.
          const authInfo = ctx.http?.authInfo
          const missing = challengeFor(tool.scope, authInfo?.scopes)
          if (missing) {
            return {
              content: [{ type: 'text' as const, text: `${missing.errorDescription}.` }],
              isError: true,
              _meta: {
                'mcp/www_authenticate': [
                  wwwAuthenticate({
                    error: 'insufficient_scope',
                    description: missing.errorDescription,
                    resourceMetadata: String(authInfo?.resourceMetadataUrl ?? ''),
                    scope: missing.scopes,
                  }),
                ],
              },
            }
          }
          const result = await invokeTool(tool, args, options.invoke)
          return {
            content: [{ type: 'text' as const, text: result.text }],
            isError: result.isError,
          }
        }
      )
    }
  }
  register(options.grantedScope)
  options.onScopeChange?.((scope) => register(scope))
  return server
}
