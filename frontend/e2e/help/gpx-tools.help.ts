import type { GpxPreviewDto, GpxPreviewListResponse } from '../../src/api/dto'
import { apiDelete, apiGet, expectOk, withApi, type AuthResponse } from '../support/api'
import { gpxOf } from '../support/routes'
import { demoTrack } from './answers'
import { test } from './capture'

/** The captures of « Utiliser les outils GPX sans équipe » (content/gpx-tools.*.md). */
test('gpx-tools', async ({ page, language, label, signInAs, shot }) => {
  const viewer = await signInAs('viewer')
  await deleteFiles(viewer)

  await page.goto('/outils-gpx')
  const main = page.getByRole('main')
  await main.getByText(label('gpxTools.listFiles.title')).waitFor()
  await shot('gpx-tools-home', {
    region: [
      main.getByRole('heading', { level: 1 }),
      ...(await main.locator('.mantine-Paper-root, .mantine-Card-root').all()),
    ],
  })

  const name = language === 'fr' ? 'Tour du lac' : 'Lake loop'
  const { id } = await withApi(viewer, async (api) =>
    expectOk<GpxPreviewDto>(
      await api.post('/api/gpx-previews', {
        multipart: {
          gpxFile: {
            name: 'lake.gpx',
            mimeType: 'application/gpx+xml',
            buffer: Buffer.from(
              gpxOf(
                name,
                demoTrack('lac').map(([lng, lat]) => [lat, lng, 450])
              )
            ),
          },
        },
      })
    )
  )
  await page.goto(`/outils-gpx/${id}`)
  await main.getByRole('heading', { level: 1, name }).waitFor()
  await shot('gpx-tools-file', {
    region: [
      page.locator('.mantine-Paper-root').filter({ has: page.getByRole('heading', { level: 1 }) }),
      page.locator('canvas.maplibregl-canvas').first(),
    ],
    highlight: [
      main.getByRole('button', { name: label('share.button') }),
      main.getByRole('button', { name: label('gpxTools.preview.saveAsRoute') }),
    ],
    // The next block starts a few pixels under the map.
    padding: { bottom: 0 },
  })
  await deleteFiles(viewer)
})

async function deleteFiles(who: AuthResponse) {
  const { previews } = await apiGet<GpxPreviewListResponse>(who, '/api/gpx-previews')
  for (const { id } of previews) await apiDelete(who, `/api/gpx-previews/${id}`)
}
