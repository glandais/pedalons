import { QueryClient } from '@tanstack/react-query'
import { AxiosError } from 'axios'
import { describe, expect, it } from 'vitest'
import { getGetPreviewQueryKey } from '@/api/endpoints/gpx-previews/gpx-previews'
import { ApiClientError } from '@/lib/apiError'
import { gpxPreviewMissing } from './ssrPreviewStatus'

async function clientWith(error?: Error) {
  const client = new QueryClient()
  if (error) {
    await client.prefetchQuery({
      queryKey: getGetPreviewQueryKey('p1'),
      queryFn: () => Promise.reject(error),
      retry: false,
    })
  }
  return client
}

const answered = (status: number) => new ApiClientError(status, { code: 'X' } as never)

describe('gpxPreviewMissing (WEB-398)', () => {
  it('a preview the API says is not there', async () => {
    const client = await clientWith(answered(404))
    expect(gpxPreviewMissing(client, { previewId: 'p1' }, true)).toBe(true)
  })

  it.each([
    ['a server failure', answered(500)],
    ['a refusal', answered(403)],
    ['no answer', new AxiosError('Network Error', 'ERR_NETWORK')],
    ['a read without error', undefined],
  ])('%s says nothing about it', async (_, error) => {
    const client = await clientWith(error)
    expect(gpxPreviewMissing(client, { previewId: 'p1' }, true)).toBe(false)
  })

  it('nor an unknown session, nor a page without a preview', async () => {
    const client = await clientWith(answered(404))
    expect(gpxPreviewMissing(client, { previewId: 'p1' }, false)).toBe(false)
    expect(gpxPreviewMissing(client, {}, true)).toBe(false)
  })
})
