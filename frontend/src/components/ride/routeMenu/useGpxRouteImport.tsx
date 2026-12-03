import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import type { RouteDto, SurfaceType, TeamDetailDto, Visibility } from '@/api/dto'
import { SurfaceType as SurfaceTypes } from '@/api/dto'
import { useCreateRoute } from '@/api/endpoints/routes/routes'
import {
  createRouteBodyRouteNameMax,
  createRouteBodyRouteNameMin,
} from '@/api/zod/routes/routes.zod'
import { defaultMedia } from '@/lib/apiUtils'
import { defaultGpxName, readGpxNames } from '@/lib/gpxNames'
import { invalidateRouteQueries } from '@/lib/routeCacheInvalidation'
import { useGpxFilePicker } from '../../route/useGpxFilePicker'

interface GpxRouteImportOptions<T> {
  team: TeamDetailDto
  /** The route is created: the host gives it to what asked for it. */
  onImported: (target: T, route: RouteDto) => void
  /** A file the form must look at first (a name too short to be one): the host opens the creation. */
  onNeedsForm?: (target: T, file: File) => void
  /**
   * The host names the route itself (the ride sheet, WEB-250): its name, visibility and surface, and
   * no creation form ever — `onNeedsForm` is not called, the file's own name is not read, and the
   * host (not this hook) announces the route created.
   */
  fields?: (target: T) => { name: string; visibility: Visibility; surfaceType: SurfaceType }
}

/**
 * « Importer un GPX » of a ride's route menu: the file dialog opens at once, and the file chosen
 * becomes a route of the team, named after its track, with the target's practice as its surface —
 * no creation form in between (docs/LEDGER_*.md WEB-237). A dialog dismissed does nothing.
 */
export function useGpxRouteImport<T>({
  team,
  onImported,
  onNeedsForm,
  fields,
}: GpxRouteImportOptions<T>) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const createRoute = useCreateRoute()
  // What the dialog was opened for, and what is being imported (one at a time)
  const pending = useRef<{ target: T; surfaceType?: SurfaceType } | null>(null)
  const [importing, setImporting] = useState<T | null>(null)

  const importFile = async (target: T, surfaceType: SurfaceType | undefined, file: File) => {
    if (!/\.gpx$/i.test(file.name)) {
      notifications.show({ message: t('routes.create.validation.invalidFileType'), color: 'red' })
      return
    }
    setImporting(target)
    try {
      const given = fields?.(target)
      const name = (given?.name ?? defaultGpxName(await readGpxNames(file)))
        .trim()
        .slice(0, createRouteBodyRouteNameMax)
      if (!given && name.length < createRouteBodyRouteNameMin) {
        onNeedsForm?.(target, file)
        return
      }
      const route = await createRoute.mutateAsync({
        teamSlug: team.slug,
        data: {
          route: {
            name,
            media: defaultMedia(),
            surfaceType: given?.surfaceType ?? surfaceType ?? SurfaceTypes.ROAD,
            visibility: given?.visibility ?? team.defaultContentVisibility,
            excludedFromGenerator: false,
          },
          gpxFile: file,
        },
      })
      invalidateRouteQueries(queryClient, team.slug)
      if (!given) {
        notifications.show({
          message: t('rides.routeMenu.imported', { name: route.name }),
          color: 'green',
        })
      }
      onImported(target, route)
    } catch {
      // The API client already said what went wrong; the ride's form is as it was
    } finally {
      setImporting(null)
    }
  }

  const picker = useGpxFilePicker((file) => {
    const asked = pending.current
    if (!asked) return
    pending.current = null
    void importFile(asked.target, asked.surfaceType, file)
  })

  return {
    input: picker.input,
    /** Opens the file dialog for `target`; must run in the click that asked for it. */
    open: (target: T, surfaceType?: SurfaceType) => {
      pending.current = { target, surfaceType }
      picker.open()
    },
    importing,
  }
}
