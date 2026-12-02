import { useMemo, useRef, useState, type MutableRefObject } from 'react'
import { useForm, type UseFormReturnType } from '@mantine/form'
import { useTranslation } from 'react-i18next'
import { Status } from '@/api/dto'
import type { PublicUserDto, RideRequest } from '@/api/dto'
import { CreateRideBody } from '@/api/zod/rides/rides.zod'
import { zodFormValidator } from '@/lib/formUtils'
import { wallTimeToInstant } from '@/utils/wallTime'

export interface RideFormState {
  form: UseFormReturnType<RideRequest>
  /** The ride's zone, kept current by `useRideFormDerived` for the validator. */
  zoneRef: MutableRefObject<string>
  leaderNames: Record<string, PublicUserDto>
  rememberLeader: (user: PublicUserDto) => void
}

/** The ride form's state and validation, shared by the previous form and the sheet. */
export function useRideForm(
  initialValues: RideRequest,
  initialZone: string,
  initialLeaders?: Record<string, PublicUserDto>
): RideFormState {
  const { t } = useTranslation()
  // The ride's zone, read by the validator below: useForm keeps the validator it was given first.
  const zoneRef = useRef(initialZone)

  const rideSchema = useMemo(
    () =>
      CreateRideBody.refine(
        (data) => {
          if (data.status === Status.DRAFT && data.publishAt) {
            // A wall time of the ride's zone, not the browser's (docs/LEDGER_*.md API-60).
            return wallTimeToInstant(data.publishAt, zoneRef.current) > new Date()
          }
          return true
        },
        {
          message: t('form.publishAt.futureRequired'),
          path: ['publishAt'],
        }
      ),
    [t]
  )

  const form = useForm<RideRequest>({
    validate: zodFormValidator<RideRequest>(rideSchema),
    initialValues,
    validateInputOnChange: true,
  })

  // The picker yields a whole user but the request only carries an id, so names are kept here
  // to render a chosen leader without a round trip. Seeded from the ride being edited.
  const [leaderNames, setLeaderNames] = useState<Record<string, PublicUserDto>>(
    () => initialLeaders ?? {}
  )
  const rememberLeader = (user: PublicUserDto) =>
    setLeaderNames((previous) => ({ ...previous, [user.id]: user }))

  return { form, zoneRef, leaderNames, rememberLeader }
}
