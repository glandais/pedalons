/**
 * REGISTERED: declared by a member, not vetted; BUILTIN: the platform's own local MCP package; METADATA_DOCUMENT: described by the document its client_id points to, not vetted
 */
export type OAuthClientKind = (typeof OAuthClientKind)[keyof typeof OAuthClientKind]

export const OAuthClientKind = {
  REGISTERED: 'REGISTERED',
  BUILTIN: 'BUILTIN',
  METADATA_DOCUMENT: 'METADATA_DOCUMENT',
} as const
