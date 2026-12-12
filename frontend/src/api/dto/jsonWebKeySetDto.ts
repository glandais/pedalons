import type { JsonWebKeyDto } from './jsonWebKeyDto.ts'

/**
 * JSON Web Key Set: the public keys that verify the tokens
 */
export interface JsonWebKeySetDto {
  /** The public keys: the current one, then those still accepted */
  keys: JsonWebKeyDto[]
}
