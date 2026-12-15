/** Contract bounds of `PlaceRequest.address`: 3..200 characters when present. */
export const PLACE_ADDRESS_MIN = 3
export const PLACE_ADDRESS_MAX = 200

/** A picked geocoder label as a place address: trimmed, cut to the bound; null when too short. */
export function addressFromLabel(label: string): string | null {
  const next = label.trim().slice(0, PLACE_ADDRESS_MAX).trimEnd()
  return next.length < PLACE_ADDRESS_MIN ? null : next
}

/**
 * What a geocoder pick does to the address text. The text is overwritten only when blank or still
 * exactly the last auto-fill; a hand-typed (or saved) address is kept and the label is offered.
 */
export function afterPick(
  current: string | undefined,
  label: string,
  autoFilled: string | null
): { address?: string; offer?: string } {
  const next = addressFromLabel(label)
  if (next == null) return {}
  if (!current?.trim() || current === autoFilled) return { address: next }
  if (current.trim() === next) return {}
  return { offer: next }
}
