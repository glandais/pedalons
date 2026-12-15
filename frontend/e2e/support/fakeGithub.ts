import { expect } from '@playwright/test'
import { stack } from './stack'

/**
 * Reads what the backend published to GitHub — on the e2e stack, the `fake-github` service
 * (docker-compose.e2e.yml, 8.), which keeps every issue it receives. The witness of what leaves for
 * GitHub, as mailpit is of the mail (docs/LEDGER_*.md ISSUE-5).
 */

/** An issue as fake-github holds it. */
export interface FakeIssue {
  number: number
  repository: string
  title: string
  body: string
  labels: string[]
  state: 'open' | 'closed'
  comments: string[]
}

/** Every issue received since the stack started, oldest first. */
export async function issues(): Promise<FakeIssue[]> {
  const url = `${stack.fakeGithubURL}/_fake/issues`
  const response = await fetch(url)
  if (!response.ok) throw new Error(`fake-github: ${url} answered ${response.status}`)
  return (await response.json()) as FakeIssue[]
}

/**
 * The first issue matching `predicate`, once the feedback worker has published it — every 2 s on the
 * e2e stack, so 30 s leave room for a busy backend.
 */
export async function waitForIssue(predicate: (issue: FakeIssue) => boolean): Promise<FakeIssue> {
  let found: FakeIssue | undefined
  await expect
    .poll(
      async () => {
        found = (await issues()).find(predicate)
        return found !== undefined
      },
      { timeout: 30_000, intervals: [500, 1_000, 2_000] }
    )
    .toBe(true)
  return found as FakeIssue
}
