import { chmod, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

export interface StoredAccount {
  scope: string
  storage: 'keyring' | 'file'
  /** File mode only: with the keyring, the token lives there. */
  refreshToken?: string
  savedAt: string
}

interface CredentialsFile {
  version: 1
  accounts: Record<string, StoredAccount>
}

export interface Credential {
  refreshToken: string
  scope: string
  storage: 'keyring' | 'file'
}

interface KeyringEntry {
  getPassword(): string | null
  setPassword(password: string): void
  deletePassword(): boolean
}
type KeyringFactory = (service: string, account: string) => KeyringEntry

const SERVICE = 'pedalons-mcp'

async function loadKeyring(): Promise<KeyringFactory | null> {
  try {
    const mod = (await import('@napi-rs/keyring')) as {
      Entry: new (s: string, a: string) => KeyringEntry
    }
    return (service, account) => new mod.Entry(service, account)
  } catch {
    return null
  }
}

/**
 * The refresh token, in the OS keyring when there is one, else in a 0600 file in a 0700 directory.
 * The access token never reaches here: it lives in memory.
 */
export class CredentialStore {
  private keyring: Promise<KeyringFactory | null> | null = null

  constructor(
    private readonly dir: string,
    private readonly options: { noKeyring?: boolean; keyring?: KeyringFactory | null } = {}
  ) {}

  private getKeyring(): Promise<KeyringFactory | null> {
    if (this.options.noKeyring) return Promise.resolve(null)
    if (this.options.keyring !== undefined) return Promise.resolve(this.options.keyring)
    return (this.keyring ??= loadKeyring())
  }

  private get file(): string {
    return path.join(this.dir, 'credentials.json')
  }

  private async read(): Promise<CredentialsFile> {
    try {
      const parsed = JSON.parse(await readFile(this.file, 'utf8')) as CredentialsFile
      if (parsed?.version === 1 && parsed.accounts) return parsed
    } catch {
      // absent or unreadable: nothing stored
    }
    return { version: 1, accounts: {} }
  }

  private async write(content: CredentialsFile): Promise<void> {
    await mkdir(this.dir, { recursive: true, mode: 0o700 })
    await chmod(this.dir, 0o700).catch(() => {})
    const temporary = `${this.file}.${process.pid}.tmp`
    await writeFile(temporary, JSON.stringify(content, null, 2), { mode: 0o600 })
    await rename(temporary, this.file)
  }

  async load(issuer: string): Promise<Credential | null> {
    const account = (await this.read()).accounts[issuer]
    if (!account) return null
    if (account.storage === 'file') {
      return account.refreshToken
        ? { refreshToken: account.refreshToken, scope: account.scope, storage: 'file' }
        : null
    }
    const keyring = await this.getKeyring()
    try {
      const token = keyring?.(SERVICE, issuer).getPassword()
      return token ? { refreshToken: token, scope: account.scope, storage: 'keyring' } : null
    } catch {
      return null
    }
  }

  async save(issuer: string, refreshToken: string, scope: string): Promise<'keyring' | 'file'> {
    const content = await this.read()
    let storage: 'keyring' | 'file' = 'file'
    const keyring = await this.getKeyring()
    if (keyring) {
      try {
        keyring(SERVICE, issuer).setPassword(refreshToken)
        storage = 'keyring'
      } catch {
        // Linux without a Secret Service, a container, CI: the file takes over.
      }
    }
    content.accounts[issuer] = {
      scope,
      storage,
      ...(storage === 'file' ? { refreshToken } : {}),
      savedAt: new Date().toISOString(),
    }
    await this.write(content)
    return storage
  }

  async clear(issuer: string): Promise<void> {
    const content = await this.read()
    const account = content.accounts[issuer]
    if (account?.storage === 'keyring') {
      try {
        ;(await this.getKeyring())?.(SERVICE, issuer).deletePassword()
      } catch {
        // already gone
      }
    }
    delete content.accounts[issuer]
    if (Object.keys(content.accounts).length === 0) await rm(this.file, { force: true })
    else await this.write(content)
  }
}
