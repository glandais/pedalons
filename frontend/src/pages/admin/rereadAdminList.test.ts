import { afterEach, describe, expect, it } from 'vitest'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { rereadAdminList } from './rereadAdminList'

describe('rereadAdminList (WEB-422)', () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  afterEach(() => queryClient.clear())

  it('does not keep a row deleted while the searched list was first being read', async () => {
    const answers: ((rows: string[]) => void)[] = []
    const observer = new QueryObserver(queryClient, {
      queryKey: ['/api/admin/things', { search: 'a' }],
      queryFn: () => new Promise<string[]>((resolve) => answers.push(resolve)),
    })
    const unsubscribe = observer.subscribe(() => {})
    expect(answers).toHaveLength(1)

    const reread = rereadAdminList(queryClient, ['/api/admin/things'])
    // The first answer left the server before the deletion, and lands after it.
    answers[0](['deleted'])
    await expect.poll(() => answers.length).toBe(2)
    answers[1]([])
    await reread

    expect(observer.getCurrentResult().data).toEqual([])
    unsubscribe()
  })
})
