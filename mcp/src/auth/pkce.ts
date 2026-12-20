import { createHash, randomBytes } from 'node:crypto'

const b64url = (buffer: Buffer): string => buffer.toString('base64url')

export function createPkce(): { verifier: string; challenge: string } {
  const verifier = b64url(randomBytes(32))
  return { verifier, challenge: b64url(createHash('sha256').update(verifier).digest()) }
}

export const createState = (): string => b64url(randomBytes(16))
