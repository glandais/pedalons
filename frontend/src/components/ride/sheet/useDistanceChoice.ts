import { useState } from 'react'
import { useUnits } from '@/hooks/useUnits'

export const MILE_M = 1609.344

export interface DistanceChoice {
  /** `any`, `other`, or a round distance in the unit shown. */
  choice: string
  setChoice: (choice: string) => void
  otherValue: string | number
  setOtherValue: (value: string | number) => void
  /** The distance wanted, in metres: undefined for « Toutes » or an empty « Autre ». */
  targetM: number | undefined
  clear: () => void
}

/** The distance wanted: one choice, « Toutes » by default. */
export function useDistanceChoice(): DistanceChoice {
  const { distanceFromDisplay, config } = useUnits()
  const [choice, setChoice] = useState('any')
  const [otherValue, setOtherValue] = useState<string | number>('')
  let targetM: number | undefined
  if (choice === 'other') {
    const meters = otherValue === '' ? undefined : distanceFromDisplay(otherValue)
    targetM = meters !== undefined && Number.isFinite(meters) && meters > 0 ? meters : undefined
  } else if (choice !== 'any') {
    targetM = Number(choice) * (config.distanceUnit === 'mi' ? MILE_M : 1000)
  }
  const clear = () => {
    setChoice('any')
    setOtherValue('')
  }
  return { choice, setChoice, otherValue, setOtherValue, targetM, clear }
}
