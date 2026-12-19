import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Select } from '@mantine/core'
import { TIMEZONE_OPTIONS } from '@/utils/timezones'
import { zoneCityName } from '@/utils/zoneLabel'

/** Value of the optional first choice « device zone »; never a real zone. */
export const DEVICE_ZONE = '__device__'

interface TimezoneSelectProps {
  label: string
  description?: string
  value: string | null | undefined
  onChange: (value: string | null) => void
  disabled?: boolean
  error?: React.ReactNode
  /** Adds « device zone » at the top of the list (value `DEVICE_ZONE`). */
  deviceLabel?: string
}

/**
 * A searchable list of IANA zones, each named by its city as the « heure de Tokyo » mention names
 * it (docs/LEDGER_*.md API-60, plan §7), with its identifier beside it to tell apart two cities of
 * the same name. A value the browser does not list — an alias the JDK accepts, set by a migration —
 * is kept at the top, or the field would show empty.
 */
export function TimezoneSelect({
  label,
  description,
  value,
  onChange,
  disabled,
  error,
  deviceLabel,
}: TimezoneSelectProps) {
  const { i18n } = useTranslation()
  const language = i18n.language
  const data = useMemo(() => {
    // The device marker is not a zone: it never joins the list as an unknown zone of its own.
    const zones =
      value && value !== DEVICE_ZONE && !TIMEZONE_OPTIONS.includes(value)
        ? [value, ...TIMEZONE_OPTIONS]
        : TIMEZONE_OPTIONS
    const options = zones.map((zone) => ({
      value: zone,
      label: `${zoneCityName(zone, language)} · ${zone}`,
    }))
    return deviceLabel ? [{ value: DEVICE_ZONE, label: deviceLabel }, ...options] : options
  }, [value, language, deviceLabel])

  return (
    <Select
      label={label}
      description={description}
      searchable
      value={value ?? null}
      onChange={onChange}
      disabled={disabled}
      error={error}
      data={data}
      maxDropdownHeight={280}
    />
  )
}
