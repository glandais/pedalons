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
  /** On a write: the read that completes what the call omits. */
  carry: CarrySpec | null
  /** Where the answer gets a webUrl, the address of the page on the website. */
  links: readonly LinkSpec[]
  response: {
    drop: readonly string[]
    keep: readonly string[] | null
    /** Path of an object (or array of objects) -> the only keys it keeps. */
    pick?: Readonly<Record<string, readonly string[]>>
  }
  timeoutMs: number
}

export interface CarryField {
  /** Where it goes: a body field, or `media.assets` in it. */
  to: string
  /** Where it comes from in the answer of the read. */
  from: string
  /** The value is a UTC instant and goes as a wall time in the `timezone` of the read. */
  wallTime: boolean
  /** Carried only when these body fields have these values (status DRAFT). */
  onlyWhen: Readonly<Record<string, string>> | null
  clear: boolean
  /** Replaces the description of the contract in the input schema. */
  description: string | null
}

export interface CarrySpec {
  /** Path template of the GET, its parameters are path parameters of the write. */
  path: string
  pathParams: readonly string[]
  fields: readonly CarryField[]
  /** Body lists whose items (matched by id) are completed from the same list of the read. */
  lists: Readonly<Record<string, { fields: readonly CarryField[] }>>
}

export interface LinkKind {
  /** `/equipes/{teamSlug}/sorties/{slug}` (`/equipes/{teamSlug}` for a team: `own`). */
  template: string
  own: boolean
}

export interface LinkSpec {
  /** Path of the objects that get a webUrl; '' is the answer itself. */
  at: string
  /** The field that tells the kind (publications: type); null when the kind is the only one. */
  by: string | null
  /** The field that carries the slug; `slug` when absent. */
  slug?: string
  /** The field that carries the team's slug; `team.slug` when absent. */
  team?: string
  kinds: Readonly<Record<string, LinkKind>>
}
