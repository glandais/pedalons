import { useRef, useState, type ReactNode } from 'react'
import type { UseFormReturnType } from '@mantine/form'
import { useTranslation } from 'react-i18next'
import type {
  GeneratedRouteDto,
  RideRequest,
  RouteDto,
  RouteGeneratorType,
  RouteRetouchOfferDto,
  RouterProfile,
  SurfaceType,
  TeamDetailDto,
} from '@/api/dto'
import { RoutePickerModal } from '../../route/RoutePickerModal'
import { CreateRouteModal } from '../../route/CreateRouteModal'
import { EditRouteModal } from '../../route/EditRouteModal'
import { RouteGeneratorModal } from '../../routeGenerator/RouteGeneratorModal'
import { RouteDeriveModal } from '../../routeRetouch/RouteDeriveModal'
import type { RideRouteMenuProps } from '../routeMenu/RideRouteMenu'
import { routeMenuQuotaReason } from '../routeMenu/routeMenuQuota'
import { useGpxRouteImport } from '../routeMenu/useGpxRouteImport'
import { useAuthStore, selectIsPlatformAdmin } from '@/store/authStore'
import { teamAccess } from '@/lib/teamAccess'
import type { GeneratedHandoff } from '@/lib/routeGenerator'
import type { RoutePickerContext } from '@/lib/routePickerContext'
import { practiceGeneratorType, practiceRouterProfile, practiceSurfaceType } from '@/lib/practice'
import type { RideFormDerived } from './useRideFormDerived'
import type { RouteTarget } from './rideFormTypes'
import { deriveSources, sameAsSources, sameTarget } from './rideRouteSources'

/** What the route creation dialog starts with, by the way the organiser came to it. */
interface CreationState {
  initialGenerated?: GeneratedHandoff
  initialDraw?: boolean
  /** A file « Importer un GPX » could not name: the form opens on it (WEB-237). */
  initialGpxFile?: File
  initialProfile?: RouterProfile
  initialSurfaceType?: SurfaceType
}

type Practice = RideRequest['groups'][number]['practice']

export interface RideRouteActions {
  routeMenuProps: (target: RouteTarget, testId: string) => RideRouteMenuProps
  setTargetRoute: (target: RouteTarget, slug: string | undefined) => void
  openEdit: (routeSlug: string) => void
  openRealign: (target: RouteTarget, routeSlug: string, offer: RouteRetouchOfferDto) => void
  importing: RouteTarget | null
  /** The dialogs, to render once inside the form, after its fields. */
  modals: ReactNode
}

/**
 * Every way to give a group (or a block of groups) a route — the picker, the generator, a GPX
 * import, drawing, « Même parcours que », « Dérivé de », « Recaler l'arrivée » — and the dialogs
 * they open. A target is a list of group indices: one group in the previous form, a block in the
 * sheet, whose groups all take the route chosen.
 */
export function useRideRouteActions({
  form,
  team,
  teamSlug,
  derived,
  label,
}: {
  form: UseFormReturnType<RideRequest>
  team: TeamDetailDto
  teamSlug: string
  derived: RideFormDerived
  /** The name shown for a group. */
  label: (index: number) => string
}): RideRouteActions {
  const { t, i18n } = useTranslation()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const groups = form.values.groups
  const { routesBySlug, startPoint, endPoint, wind } = derived

  const [showRoutePickerModal, setShowRoutePickerModal] = useState(false)
  const [creation, setCreation] = useState<CreationState | null>(null)
  // The chosen route being edited in a dialog over the form (WEB-238)
  const [editingRoute, setEditingRoute] = useState<string | null>(null)
  // A retouch put in place of the edited route's track (« Recaler l'arrivée », WEB-242)
  const [editingGenerated, setEditingGenerated] = useState<GeneratedHandoff | undefined>()
  const [generatorOpen, setGeneratorOpen] = useState(false)
  const [derive, setDerive] = useState<{
    routeSlug: string
    offer: RouteRetouchOfferDto
    /** « Recaler l'arrivée »: the finish moved onto the ride's (WEB-242); « Dérivé de » otherwise */
    realign?: { canEdit: boolean }
  } | null>(null)
  const [pickerTarget, setPickerTarget] = useState<RouteTarget | null>(null)

  const canSortByLastUsed = teamAccess(team, isPlatformAdmin).isOrganizer
  const quotaReason = routeMenuQuotaReason(t, i18n.language, team.plannerQuota, isPlatformAdmin)

  /** The practice every group of the target shares: none when they differ. */
  const targetPractice = (target: RouteTarget | null): Practice => {
    if (!target || target.indices.length === 0) return undefined
    const first = groups[target.indices[0]]?.practice
    return target.indices.every((i) => groups[i]?.practice === first) ? first : undefined
  }
  const subjectOf = (target: RouteTarget) =>
    target.indices.length === 1
      ? { name: label(target.indices[0]) }
      : {
          name: new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(
            target.indices.map(label)
          ),
        }
  const pickerContext: RoutePickerContext = {
    start: startPoint,
    end: endPoint,
    wind,
    practice: targetPractice(pickerTarget),
    subject: pickerTarget ? subjectOf(pickerTarget) : undefined,
    canSortByLastUsed,
  }
  const generateHintFor = (practice: Practice) =>
    startPoint
      ? practice
        ? t('rides.routeMenu.generateHintPractice', { practice: t(`practice.${practice}`) })
        : t('rides.routeMenu.generateHint')
      : undefined

  const setTargetRoute = (target: RouteTarget, slug: string | undefined) => {
    for (const i of target.indices) form.setFieldValue(`groups.${i}.routeSlug`, slug)
  }

  const openPicker = (target: RouteTarget) => {
    setPickerTarget(target)
    setShowRoutePickerModal(true)
  }
  const openGenerator = (target: RouteTarget) => {
    setPickerTarget(target)
    setShowRoutePickerModal(false)
    setGeneratorOpen(true)
  }
  function practiceSurfaceOf(target: RouteTarget | null) {
    const practice = targetPractice(target)
    return practice ? practiceSurfaceType(practice) : undefined
  }
  // « Importer un GPX »: the file dialog at once, the route created from it and taken; the
  // creation form only for a file it cannot name (docs/LEDGER_*.md WEB-237).
  // The import is asynchronous and aims at indices: the groups' routes as they were when the file
  // was chosen. A group whose route changed meanwhile (taken out of its block, « Même parcours
  // que ») keeps the route it was given since.
  const importBaseline = useRef<Array<string | undefined>>([])
  const gpxImport = useGpxRouteImport<RouteTarget>({
    team,
    onImported: (target, route) => {
      const current = form.getValues().groups
      setTargetRoute(
        {
          indices: target.indices.filter(
            (i, position) => current[i]?.routeSlug === importBaseline.current[position]
          ),
        },
        route.slug
      )
    },
    onNeedsForm: (target, file) => {
      setPickerTarget(target)
      setCreation({ initialGpxFile: file, initialSurfaceType: practiceSurfaceOf(target) })
    },
  })
  const openImport = (target: RouteTarget) => {
    importBaseline.current = target.indices.map((i) => groups[i]?.routeSlug)
    gpxImport.open(target, practiceSurfaceOf(target))
  }
  const importingFor = (target: RouteTarget) => {
    const busy = gpxImport.importing
    return !!busy && sameTarget(busy, target)
  }
  const openDraw = (target: RouteTarget) => {
    setPickerTarget(target)
    const practice = targetPractice(target)
    setCreation({
      initialDraw: true,
      initialProfile: practice ? practiceRouterProfile(practice) : undefined,
      initialSurfaceType: practiceSurfaceOf(target),
    })
  }
  const closeCreation = () => {
    setCreation(null)
    setPickerTarget(null)
  }
  const generatorPractice = targetPractice(pickerTarget)
  // « Recaler l'arrivée »: the retouch's finish moved onto the ride's place (WEB-242). Its result
  // replaces the route's track when the organiser may edit it, or becomes a new route of the target.
  const openRealign = (target: RouteTarget, slug: string, offer: RouteRetouchOfferDto) => {
    const canEdit = !!routesBySlug.get(slug)?.permissions?.canEdit
    setPickerTarget(target)
    setDerive({ routeSlug: slug, offer, realign: { canEdit } })
  }

  const routeMenuProps = (target: RouteTarget, testId: string): RideRouteMenuProps => ({
    testId,
    teamSlug,
    hasRoute: !!groups[target.indices[0]]?.routeSlug,
    onSelect: () => openPicker(target),
    onGenerate: () => openGenerator(target),
    generateHint: generateHintFor(targetPractice(target)),
    onImport: () => openImport(target),
    importing: importingFor(target),
    onDraw: () => openDraw(target),
    quotaReason,
    sameAs: sameAsSources(groups, target, routesBySlug, label, i18n.language),
    onSameAs: (source) => setTargetRoute(target, source.routeSlug),
    deriveFrom: deriveSources(groups, target, routesBySlug, label),
    onDerive: (source, offer) => {
      setPickerTarget(target)
      setDerive({ routeSlug: source.routeSlug, offer })
    },
  })

  const modals = (
    <>
      <RoutePickerModal
        isOpen={showRoutePickerModal}
        onClose={() => {
          setShowRoutePickerModal(false)
          setPickerTarget(null)
        }}
        onSelect={(route: RouteDto | null) => {
          if (pickerTarget) setTargetRoute(pickerTarget, route ? route.slug : undefined)
          setShowRoutePickerModal(false)
          setPickerTarget(null)
        }}
        teamSlug={teamSlug}
        selectedRouteSlug={pickerTarget ? groups[pickerTarget.indices[0]]?.routeSlug : null}
        title={pickerContext ? undefined : t('rides.create.form.route.selectForGroup')}
        context={pickerContext}
        onGenerate={() => {
          setShowRoutePickerModal(false)
          setGeneratorOpen(true)
        }}
        onCreateNew={() => {
          setShowRoutePickerModal(false)
          setCreation({ initialSurfaceType: practiceSurfaceOf(pickerTarget) })
        }}
      />

      {generatorOpen && (
        <RouteGeneratorModal
          opened
          onClose={() => {
            setGeneratorOpen(false)
            setPickerTarget(null)
          }}
          team={team}
          initialParams={{
            start: derived.weatherPoint,
            end: endPoint,
            type: generatorPractice ? practiceGeneratorType(generatorPractice) : undefined,
            unplaced: { start: derived.unplacedStart, end: derived.unplacedEnd },
          }}
          onUse={(candidate: GeneratedRouteDto, type: RouteGeneratorType) => {
            setGeneratorOpen(false)
            setCreation({
              initialGenerated: {
                polyline: candidate.polyline,
                type,
                distanceM: candidate.distanceM,
              },
              initialSurfaceType: generatorPractice
                ? practiceSurfaceType(generatorPractice)
                : undefined,
            })
          }}
        />
      )}

      {derive && (
        <RouteDeriveModal
          opened
          onClose={() => {
            setDerive(null)
            setPickerTarget(null)
          }}
          team={team}
          routeSlug={derive.routeSlug}
          offer={derive.offer}
          variant={derive.realign ? 'realign' : 'derive'}
          endPlaceId={form.values.endPlaceId ?? form.values.startPlaceId}
          onEdit={
            derive.realign?.canEdit
              ? (handoff) => {
                  // The route itself gets the new finish: the ride keeps it by its slug
                  setEditingGenerated(handoff)
                  setEditingRoute(derive.routeSlug)
                  setDerive(null)
                  setPickerTarget(null)
                }
              : undefined
          }
          onOpen={(handoff) => {
            setDerive(null)
            setCreation({
              initialGenerated: handoff,
              initialSurfaceType: generatorPractice
                ? practiceSurfaceType(generatorPractice)
                : undefined,
            })
          }}
        />
      )}

      {gpxImport.input}
      <EditRouteModal
        team={team}
        routeSlug={editingRoute}
        initialGenerated={editingGenerated}
        onClose={() => {
          setEditingRoute(null)
          setEditingGenerated(undefined)
        }}
      />
      <CreateRouteModal
        isOpen={creation !== null}
        onClose={closeCreation}
        onRouteCreated={(route: RouteDto) => {
          if (pickerTarget) setTargetRoute(pickerTarget, route.slug)
          closeCreation()
        }}
        team={team}
        initialGpxFile={creation?.initialGpxFile}
        initialDraw={creation?.initialDraw}
        initialGenerated={creation?.initialGenerated}
        initialProfile={creation?.initialProfile}
        initialSurfaceType={creation?.initialSurfaceType}
      />
    </>
  )

  return {
    routeMenuProps,
    setTargetRoute,
    openEdit: (routeSlug) => setEditingRoute(routeSlug),
    openRealign,
    importing: gpxImport.importing,
    modals,
  }
}
