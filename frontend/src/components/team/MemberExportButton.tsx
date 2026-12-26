import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconDownload } from '@tabler/icons-react'
import type { TeamDetailDto } from '@/api/dto'
import { fetchAllMembers, memberExportFileName, membersCsv } from './memberExport'

// Safari reads the blob after the click returns: revoking at once would give it nothing.
const REVOKE_AFTER_MS = 10_000

function download(content: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS)
}

/** « Exporter » on the admin's members page: the whole team as a CSV file (API-342). */
export function MemberExportButton({ team }: { team: TeamDetailDto }) {
  const { t, i18n } = useTranslation()
  const [exporting, setExporting] = useState(false)
  // Also the lock: a second click lands before the button has re-rendered as loading.
  const running = useRef<AbortController | null>(null)

  useEffect(() => () => running.current?.abort(), [])

  const handleExport = async () => {
    if (running.current) return
    const controller = new AbortController()
    running.current = controller
    setExporting(true)
    try {
      const members = await fetchAllMembers(team.slug, controller.signal)
      if (controller.signal.aborted) return
      const { language } = i18n
      const { timezone } = team
      download(
        membersCsv(members, { t, language, timezone }),
        memberExportFileName(team.slug, new Date(), language, timezone)
      )
      notifications.show({
        message: t('teams.members.export.done', { count: members.length }),
        color: 'green',
      })
    } catch {
      if (!controller.signal.aborted) {
        notifications.show({ message: t('teams.members.export.failed'), color: 'red' })
      }
    } finally {
      running.current = null
      setExporting(false)
    }
  }

  return (
    <Button
      variant="default"
      onClick={() => void handleExport()}
      loading={exporting}
      leftSection={<IconDownload size={16} />}
      aria-label={t('teams.members.export.ariaLabel')}
    >
      {t('teams.members.export.action')}
    </Button>
  )
}
