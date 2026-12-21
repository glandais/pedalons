import { useTranslation } from 'react-i18next'
import { DraftFooter, type DraftFooterProps } from '@/components/common/draft/DraftFooter'
import type { InvalidField } from './rideAutosave'

export type RideSheetFooterProps = Omit<DraftFooterProps, 'lacking' | 'notes' | 'words'> & {
  /** What the form refuses, to name it when the ride cannot be saved. */
  missing?: InvalidField[]
  /** Groups the ride gives no route yet, when the team has routes: they will read « Parcours à venir ». */
  groupsWithoutRoute: number
}

/** The foot of the ride sheet (docs/LEDGER_*.md WEB-253): the shared one, in the ride's words. */
export function RideSheetFooter({ missing, groupsWithoutRoute, ...props }: RideSheetFooterProps) {
  const { t } = useTranslation()
  const fieldNames: Record<Exclude<InvalidField, 'other'>, string> = {
    name: t('rides.sheet.footer.field.name'),
    dateTime: t('rides.sheet.footer.field.dateTime'),
    groups: t('rides.sheet.footer.field.groups'),
  }
  return (
    <DraftFooter
      {...props}
      lacking={(missing ?? [])
        .filter((field): field is Exclude<InvalidField, 'other'> => field !== 'other')
        .map((field) => fieldNames[field])}
      notes={
        groupsWithoutRoute > 0
          ? [
              {
                testId: 'sheet-footer-upcoming',
                text: t('rides.sheet.footer.upcoming', { count: groupsWithoutRoute }),
              },
            ]
          : []
      }
      words={{
        // The draft is made when the title is left after a change: a name from a template changes
        // nothing to that (docs/LEDGER_*.md WEB-349)
        notCreated: (missing ?? []).includes('name')
          ? t('rides.sheet.footer.notCreated')
          : t('rides.sheet.footer.notCreatedNamed'),
        conflict: t('rides.sheet.footer.conflict'),
      }}
    />
  )
}
