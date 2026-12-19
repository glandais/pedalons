import { ErrorCode } from '@/api/dto'
import type { RideDto, RideRequest } from '@/api/dto'
import {
  useDraftAutosave,
  type DraftAutosave,
  type DraftAutosaveOptions,
} from '@/hooks/useDraftAutosave'
import { autosaveSignature, namedGroups } from './rideAutosave'

export type { AutosaveState, SaveContext } from '@/hooks/useDraftAutosave'

/** What a ride sheet saves, and how it tells a change from the ids a save hands back. */
export const RIDE_AUTOSAVE = {
  signature: autosaveSignature,
  prepare: (values: RideRequest): RideRequest => ({
    ...values,
    groups: namedGroups(values.groups),
  }),
  conflictCode: ErrorCode.RIDE_VERSION_CONFLICT,
}

export type RideAutosaveOptions = Omit<
  DraftAutosaveOptions<RideRequest, RideDto>,
  keyof typeof RIDE_AUTOSAVE | 'entity'
> & {
  /** The ride as the page read it; absent on creation. */
  ride?: { slug: string; version: number }
}

/** The ride sheet's saving (docs/LEDGER_*.md WEB-253). */
export function useRideAutosave({
  ride,
  ...options
}: RideAutosaveOptions): DraftAutosave<RideRequest, RideDto> {
  return useDraftAutosave({ ...options, ...RIDE_AUTOSAVE, entity: ride })
}
