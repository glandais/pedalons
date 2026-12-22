import { useParams } from 'react-router-dom'
import { Box } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { MapColorFullscreenView } from '@/components/route/MapColorFullscreenView'
import { LoadingPage } from '@/components/common/LoadingSpinner'
import { paths } from '@/config/paths'
import { useBarePageTitle } from '@/hooks/useDocumentTitle'
import { useCanonicalPath } from '@/hooks/useCanonicalPath'
import { readState } from '@/lib/listQuery'
import {
  previewWindLeg,
  useGpxPreviewData,
  useGpxPreviewWeather,
} from '@/pages/gpxtool/gpxPreviewData'
import { GpxPreviewUnavailable } from './GpxPreviewUnavailable'

/**
 * Fullscreen map for an analysed GPX preview (`.../map`). Bare layout (no AppShell), so it owns its
 * own `document.title`. Mirrors {@link GpxPreviewPage}'s data flow; a missing preview falls back to
 * the GPX tools landing page, one that could not be read says so here.
 */
export function GpxPreviewFullscreenMapPage() {
  const { previewId } = useParams<{ previewId: string }>()
  const { t } = useTranslation()

  const previewQuery = useGpxPreviewData(previewId)
  const preview = previewQuery.data
  const { weather } = useGpxPreviewWeather(preview)

  useCanonicalPath(preview ? paths.gpxToolsMap(preview.id) : undefined)

  useBarePageTitle('gpx-tools-map', { gpxPreview: preview })

  if (readState(previewQuery).isLoading) {
    return <LoadingPage message={t('gpxTools.title')} />
  }

  if (!preview) {
    // No AppShell around it, hence no margin of its own.
    return (
      <Box p="md">
        <GpxPreviewUnavailable query={previewQuery} />
      </Box>
    )
  }

  return (
    <MapColorFullscreenView
      route={preview}
      title={preview.name}
      backTo={paths.gpxToolsView(preview.id)}
      windLeg={previewWindLeg(weather.data)}
      windAttribution={weather.data?.attribution}
      windSubject="track"
      timezone={preview.departureTimezone}
    />
  )
}
