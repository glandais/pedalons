import { useRef, useState } from 'react'
import type { UseFormReturnType } from '@mantine/form'
import type { StageRequest, TripRequest } from '@/api/dto'
import {
  dateOrder,
  departureDiffers,
  departureOfStages,
  moveDeparture,
  stageDateFindings,
  swapStages,
} from '@/pages/trip/tripDates'
import type { WallTime } from '@/utils/wallTime'

/** What the last move of the departure did, and the dates that « Annuler » puts back. */
interface DepartureShift {
  days: number
  dateTime: WallTime
  stageDates: WallTime[]
}

interface TripDatesOptions {
  form: UseFormReturnType<TripRequest>
  /** Each stage's zone, in the order of the list. */
  stageZones: string[]
  tripZone: string
  /** The trip exists: the departure it was recorded with is shown until a date is touched (C4). */
  recorded: boolean
}

/**
 * The gestures on the dates of a trip's form (docs/LEDGER_*.md WEB-361), over the pure rule of
 * `tripDates.ts`. With stages, the departure is never a date of its own: it is read from them, and
 * changing it moves them.
 */
export function useTripDates({ form, stageZones, tripZone, recorded }: TripDatesOptions) {
  const [shift, setShift] = useState<DepartureShift | null>(null)
  // The form never corrects itself on opening: it would look unsaved before anyone touched it.
  const [untouched, setUntouched] = useState(recorded)

  // A key per stage that follows it when it moves: every change of the list goes through here.
  const nextKey = useRef(0)
  const freshKeys = (count: number) => Array.from({ length: count }, () => `s${nextKey.current++}`)
  const [keys, setKeys] = useState(() => freshKeys(form.values.stages.length))

  const { stages, dateTime } = form.values
  const deduced = departureOfStages(stages, stageZones, tripZone)
  const differs = untouched && departureDiffers(dateTime, stages, stageZones, tripZone)
  const departure = differs ? dateTime : (deduced ?? dateTime)

  /** Writes the stages, and the departure they give: the trip keeps it once the last one is gone. */
  const write = (next: StageRequest[], zones: string[], fallback = departure) => {
    form.setFieldValue('stages', next)
    form.setFieldValue('dateTime', departureOfStages(next, zones, zones[0] ?? tripZone) ?? fallback)
    setUntouched(false)
  }

  const changeDeparture = (wall: WallTime) => {
    const current = form.getValues().stages
    if (current.length === 0) {
      form.setFieldValue('dateTime', wall)
      return
    }
    const moved = moveDeparture(current, stageZones, tripZone, wall)
    // Picking a day then another is one move: « Annuler » goes back to before the first.
    const days = (shift?.days ?? 0) + moved.days
    const origin = shift ?? {
      dateTime: departure,
      stageDates: current.map((stage) => stage.dateTime),
    }
    setShift(days === 0 ? null : { ...origin, days })
    write(moved.stages, stageZones)
  }

  const undoShift = () => {
    if (!shift) return
    const restored = form
      .getValues()
      .stages.map((stage, index) => ({ ...stage, dateTime: shift.stageDates[index]! }))
    write(restored, stageZones)
    setShift(null)
  }

  /** Any other gesture on the dates or the list: what « Annuler » remembers no longer fits it. */
  const edit = (next: StageRequest[], zones: string[] = stageZones) => {
    write(next, zones)
    setShift(null)
  }

  const changeStageDate = (index: number, wall: WallTime) =>
    edit(
      form
        .getValues()
        .stages.map((stage, i) => (i === index ? { ...stage, dateTime: wall } : stage))
    )

  /** The same when the list itself changes: errors are kept by position, and would miss their stage. */
  const relist = (next: StageRequest[], zones: string[], nextKeys: string[]) => {
    form.clearErrors()
    edit(next, zones)
    setKeys(nextKeys)
  }

  /** Adds a stage at the end and returns its key. */
  const addStage = (stage: StageRequest): string => {
    const [key] = freshKeys(1)
    relist(
      [...form.getValues().stages, stage],
      [...stageZones, stageZones.at(-1) ?? tripZone],
      [...keys, key!]
    )
    return key!
  }

  const removeStage = (index: number) => {
    const others = <T>(list: T[]) => list.filter((_, i) => i !== index)
    relist(others(form.getValues().stages), others(stageZones), others(keys))
  }

  const moveStage = (from: number, to: number) => {
    const order = keys.map((_, i) => (i === from ? to : i === to ? from : i))
    relist(
      swapStages(form.getValues().stages, from, to),
      order.map((i) => stageZones[i]!),
      order.map((i) => keys[i]!)
    )
  }

  /** Puts the stages back in the order of their dates. */
  const sortStages = () => {
    const current = form.getValues().stages
    const order = dateOrder(current, stageZones)
    relist(
      order.map((index) => current[index]!),
      order.map((index) => stageZones[index]!),
      order.map((index) => keys[index]!)
    )
  }

  /** A save landed: the server made the trip leave with its stages, there is nothing to correct. */
  const settleDeparture = () => setUntouched(false)

  /** The form has gone back to what was saved. */
  const reset = () => {
    setShift(null)
    setUntouched(recorded)
    setKeys(freshKeys(form.getValues().stages.length))
  }

  const findings = stageDateFindings(stages, stageZones)

  return {
    /** One per stage, in the order of the list. */
    keys,
    /** What the « Départ du voyage » field shows. */
    departure,
    /** What is saved: always the stages', when there are some. */
    savedDeparture: deduced ?? dateTime,
    /** C4: the departure the stages give, when the recorded one is another. */
    stagesDeparture: differs ? deduced : undefined,
    leaveWithStages: () => edit(form.getValues().stages),
    shiftedDays: shift ? Math.abs(shift.days) : 0,
    findings,
    outOfOrder: findings.filter((finding) => finding?.kind === 'before-previous').length,
    changeDeparture,
    undoShift,
    changeStageDate,
    addStage,
    removeStage,
    moveStage,
    sortStages,
    settleDeparture,
    reset,
  }
}
