import type { CarryField, CarrySpec } from './types.js'

type Obj = Record<string, unknown>

const isObj = (value: unknown): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function getAt(value: unknown, dotted: string): unknown {
  let at = value
  for (const key of dotted.split('.')) {
    if (!isObj(at)) return undefined
    at = at[key]
  }
  return at
}

/** Copy of `target` with the value at `dotted` set; the objects on the way are copied, not changed. */
function setAt(target: Obj, dotted: string, value: unknown): Obj {
  const [head, ...rest] = dotted.split('.') as [string, ...string[]]
  if (rest.length === 0) return { ...target, [head]: value }
  const child = isObj(target[head]) ? target[head] : {}
  return { ...target, [head]: setAt(child, rest.join('.'), value) }
}

/**
 * A UTC instant as the wall time the API reads in a zone (2026-12-20T08:00:00Z, Europe/Paris ->
 * 2026-12-20T09:00:00). Daylight saving is the zone's: the offset is the one of that very instant.
 */
export function wallTime(instant: unknown, zone: unknown): string | undefined {
  if (typeof instant !== 'string' || typeof zone !== 'string') return undefined
  const date = new Date(instant)
  if (Number.isNaN(date.getTime())) return undefined
  let parts: Intl.DateTimeFormatPart[]
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(date)
  } catch {
    return undefined
  }
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  // Some engines still write midnight as 24 even in h23.
  const hour = get('hour') === '24' ? '00' : get('hour')
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}:${get('second')}`
}

interface Source {
  /** The `timezone` of the object read, for the wall times. */
  zone: unknown
  /** The body being completed, for `onlyWhen`. */
  body: Obj
}

function complete(target: Obj, from: unknown, fields: readonly CarryField[], source: Source): Obj {
  let out = target
  for (const field of fields) {
    // A value the call sent, even null, is the person's: only what is absent is carried.
    if (getAt(out, field.to) !== undefined) continue
    if (field.onlyWhen) {
      if (!Object.entries(field.onlyWhen).every(([key, value]) => source.body[key] === value))
        continue
    }
    let value = getAt(from, field.from)
    if (value === undefined || value === null) continue
    if (field.wallTime) {
      value = wallTime(value, source.zone)
      if (value === undefined) continue
    }
    out = setAt(out, field.to, value)
  }
  return out
}

/** The arguments of a write, completed with what the read says and the call left out. */
export function applyCarry(
  carry: CarrySpec,
  args: Record<string, unknown>,
  current: unknown
): Record<string, unknown> {
  const source: Source = { zone: getAt(current, 'timezone'), body: args }
  let out = complete(args, current, carry.fields, source)
  for (const [name, list] of Object.entries(carry.lists)) {
    const sent = out[name]
    const stored = getAt(current, name)
    if (!Array.isArray(sent) || !Array.isArray(stored)) continue
    out = {
      ...out,
      [name]: sent.map((item: unknown) => {
        if (!isObj(item) || typeof item.id !== 'string') return item
        const match = stored.find((s: unknown) => isObj(s) && s.id === item.id)
        return match ? complete(item, match, list.fields, source) : item
      }),
    }
  }
  return out
}
