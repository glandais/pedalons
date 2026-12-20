import type * as z from 'zod'

/** The scopes a tool can need; the ladder is closed upwards by the authorization server. */
export type ToolScope = 'read' | 'participate' | 'content'

export interface ToolDefinition {
  name: string
  title: string
  description: string
  operationId: string
  scope: ToolScope
  method: 'GET' | 'POST' | 'PUT' | 'PATCH'
  /** Path template of the contract, `/api/teams/{teamSlug}`. */
  path: string
  pathParams: readonly string[]
  queryParams: readonly string[]
  /** Names of the body fields flattened into the input; null when the operation has no body. */
  bodyParams: readonly string[] | null
  /** When set, the whole body is nested under this input key. */
  bodyKey: string | null
  /** Values added to the request whatever the model says (view=COMPACT...). */
  fixed: Readonly<Record<string, unknown>>
  inputSchema: z.ZodObject
  annotations: {
    readOnlyHint: boolean
    destructiveHint: boolean
    idempotentHint: boolean
    openWorldHint: boolean
  }
  response: { drop: readonly string[]; keep: readonly string[] | null }
  timeoutMs: number
}
