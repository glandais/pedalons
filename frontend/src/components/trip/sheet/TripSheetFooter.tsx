import { useTranslation } from 'react-i18next'
import {
  DraftFooter,
  type DraftFooterNote,
  type DraftFooterProps,
} from '@/components/common/draft/DraftFooter'

type TripSheetFooterProps = Omit<
  DraftFooterProps,
  'lacking' | 'notes' | 'words' | 'closeOnPhone'
> & {
  nameMissing: boolean
  /** Stages that leave before the previous one: said, never blocking. */
  outOfOrder: number
  stagesWithoutRoute: number
}

/** The foot of the trip sheet (docs/LEDGER_*.md WEB-360, WEB-363): the shared one, in the trip's words. */
export function TripSheetFooter({
  nameMissing,
  outOfOrder,
  stagesWithoutRoute,
  ...props
}: TripSheetFooterProps) {
  const { t } = useTranslation()
  const notes: DraftFooterNote[] = []
  if (outOfOrder > 0) {
    notes.push({
      testId: 'trip-footer-order',
      text: t('trips.dates.outOfOrder', { count: outOfOrder }),
    })
  }
  if (stagesWithoutRoute > 0) {
    notes.push({
      testId: 'trip-footer-upcoming',
      text: t('trips.sheet.footer.withoutRoute', { count: stagesWithoutRoute }),
    })
  }
  return (
    <DraftFooter
      {...props}
      lacking={nameMissing ? [t('trips.sheet.footer.title')] : undefined}
      notes={notes}
      words={{
        // Said as the ride sheet does: a title already there still waits for a change (WEB-349)
        notCreated: nameMissing
          ? t('trips.sheet.footer.notCreated')
          : t('trips.sheet.footer.notCreatedNamed'),
        conflict: t('trips.sheet.footer.conflict'),
      }}
      closeOnPhone={false}
    />
  )
}
