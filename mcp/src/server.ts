import { McpServer } from '@modelcontextprotocol/server'
import { TOOLS } from './generated/tools.js'
import { VERSION } from './version.js'
import { invokeTool, type InvokeContext } from './tools/invoke.js'
import { allows } from './tools/scopes.js'
import type { ToolDefinition } from './tools/types.js'

export interface ServerOptions {
  invoke: InvokeContext
  /** Scope string the person granted: the tools it does not cover are not listed. */
  grantedScope: string
  tools?: readonly ToolDefinition[]
}

/** The tools a granted scope covers (the ladder is closed upwards). */
export function toolsFor(
  grantedScope: string,
  tools: readonly ToolDefinition[] = TOOLS
): ToolDefinition[] {
  return tools.filter((tool) => allows(grantedScope, tool.scope))
}

export function createServer(options: ServerOptions): McpServer {
  const server = new McpServer({ name: 'pedalons', title: 'Pedalons', version: VERSION })
  for (const tool of toolsFor(options.grantedScope, options.tools)) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: tool.annotations,
      },
      async (args: Record<string, unknown>) => {
        const result = await invokeTool(tool, args, options.invoke)
        return { content: [{ type: 'text' as const, text: result.text }], isError: result.isError }
      }
    )
  }
  return server
}
