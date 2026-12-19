import type { UseFormReturnType } from '@mantine/form'
import { useTranslation } from 'react-i18next'
import type { RideRequest, RouteDetailDto, TeamDetailDto } from '@/api/dto'
import { useRouteCreation, type RouteCreation } from '../../route/choice/useRouteCreation'
import { sheetRouteName, sheetRouteVisibility, targetPractice } from './sheetRoutes'

export type { CreationExtra } from '../../route/choice/useRouteCreation'
export type SheetRouteCreation = RouteCreation

/**
 * The creation of routes for the groups of a ride (docs/LEDGER_*.md WEB-250): named « {sortie} –
 * {groupes} », their visibility aligned on the ride's, their surface from the groups' practice.
 * What was made for the ride goes with its save (`RideRequest.createdRouteSlugs`) and reads back as
 * `createdForRideId` (ledger `API-246`).
 */
export function useSheetRouteCreation({
  form,
  team,
  label,
  dateLabel,
  rideId,
  known,
}: {
  form: UseFormReturnType<RideRequest>
  team: TeamDetailDto
  label: (index: number) => string
  dateLabel: string
  /** The ride, once it exists: a route is « made for this ride » when its `createdForRideId` is this id. */
  rideId?: string
  /** The bulk rows seen while the sheet was open, by slug. */
  known: (slug: string) => RouteDetailDto | undefined
}): SheetRouteCreation {
  const { t, i18n } = useTranslation()
  return useRouteCreation({
    team,
    host: 'ride',
    slots: {
      slugAt: (index) => form.getValues().groups[index]?.routeSlug,
      setSlug: (index, slug) => form.setFieldValue(`groups.${index}.routeSlug`, slug),
      label,
      practiceOf: (target) => targetPractice(form.getValues().groups, target),
      nameFor: (target) =>
        sheetRouteName({
          rideName: form.getValues().name ?? '',
          groupNames: target.indices.map(label),
          dateLabel,
          language: i18n.language,
          t,
        }),
      visibility: () =>
        sheetRouteVisibility(
          form.getValues().visibility,
          team.allowedContentVisibilities.route,
          team.defaultContentVisibility
        ),
    },
    isMarked: (slug) => rideId !== undefined && known(slug)?.createdForRideId === rideId,
    known,
  })
}
