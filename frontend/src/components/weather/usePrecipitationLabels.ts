import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import type { WeatherConditionsDto } from '@/api/dto'
import { WeatherCondition } from '@/api/dto'
import { useUnits } from '@/hooks/useUnits'

/**
 * What falls reads « Neige » when the server forecasts snow, « Pluie » for everything else — a
 * shower, an overcast hour, a condition this build does not know (docs/LEDGER_*.md MOB-232).
 *
 * Here rather than in `weatherDisplay.ts`, which the app's embedded planner bundles: touching that
 * file means rebuilding the planner.
 */
export function isSnow(condition: string | undefined): boolean {
  return condition === WeatherCondition.SNOW
}

/** The rain or the snow of one forecast hour, in words. */
export function usePrecipitationLabels() {
  const { t } = useTranslation()
  const { precipitation } = useUnits()

  /**
   * « Pluie 60 % · 1,2 mm », « Neige 60 % »: the chance, with the amount when there is some.
   * Nothing without a chance: none in the model is not a measured 0 %.
   */
  const chance = useCallback(
    ({
      condition,
      precipitationProbability: probability,
      precipitation: mm,
    }: WeatherConditionsDto) => {
      if (probability === undefined) return undefined
      if (mm > 0) {
        const amount = precipitation(mm)
        return isSnow(condition)
          ? t('rides.weather.snowWithAmount', { probability, amount })
          : t('rides.weather.precipitationWithAmount', { probability, amount })
      }
      return isSnow(condition)
        ? t('rides.weather.snow', { probability })
        : t('rides.weather.precipitation', { probability })
    },
    [t, precipitation]
  )

  return { chance }
}
