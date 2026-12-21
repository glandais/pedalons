import type { TrackDto } from '@/api/dto'
import type { useClimbView } from '@/hooks/useClimbView'
import { ClimbDetail } from '@/components/route/climbs/ClimbDetail'
import { ClimbPanel, PUBLICATION_COLUMN_WIDE } from '@/components/route/climbs/ClimbPanel'

/** An open climb's detail takes the whole column, on a computer (a sheet on a phone). */
export function ClimbColumnPanel({
  climbs,
  tracks,
}: {
  climbs: ReturnType<typeof useClimbView>
  tracks: TrackDto[] | undefined
}) {
  return (
    <ClimbPanel
      placement="column"
      wideQuery={PUBLICATION_COLUMN_WIDE}
      opened={!!climbs.openRef}
      label={climbs.label}
      focusOnOpen={climbs.fromList}
      onClose={climbs.close}
    >
      {climbs.openRef && tracks && (
        <ClimbDetail climb={climbs.openRef} tracks={tracks} onBack={climbs.close} />
      )}
    </ClimbPanel>
  )
}
