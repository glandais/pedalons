import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router-dom'
import { GpxPreviewView } from '@/components/gpxtool/GpxPreviewView'
import { LoadingPage } from '@/components/common/LoadingSpinner'
import { readState } from '@/lib/listQuery'
import { useGpxPreviewData } from '@/pages/gpxtool/gpxPreviewData'
import { GpxPreviewUnavailable } from './GpxPreviewUnavailable'

export function GpxPreviewPage() {
  const { previewId } = useParams<{ previewId: string }>()
  const { t } = useTranslation()

  const previewQuery = useGpxPreviewData(previewId)
  const preview = previewQuery.data

  if (readState(previewQuery).isLoading) {
    return <LoadingPage message={t('gpxTools.title')} />
  }

  if (!preview) {
    return <GpxPreviewUnavailable query={previewQuery} />
  }

  return <GpxPreviewView preview={preview} />
}
