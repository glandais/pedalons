import { McpServer } from '@modelcontextprotocol/server'
import { TOOLS } from './generated/tools.js'
import type { SkillCatalog } from './skills.js'
import { VERSION } from './version.js'
import { invokeTool, type InvokeContext } from './tools/invoke.js'
import { allows, challengeFor } from './tools/scopes.js'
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
  for (const tool of toolsFor(options.grantedScope, options.tools)) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: tool.annotations,
        // Only when the request carries a verified token (HTTP); stdio never has one.
        scopeChallenge: ({ authInfo }) => challengeFor(tool.scope, authInfo?.scopes),
      },
      async (args: Record<string, unknown>) => {
        const result = await invokeTool(tool, args, options.invoke)
        return { content: [{ type: 'text' as const, text: result.text }], isError: result.isError }
      }
    )
  }
  return server
}
