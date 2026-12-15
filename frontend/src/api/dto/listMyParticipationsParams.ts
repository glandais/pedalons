import type { ListViewMode } from './listViewMode.ts'
import type { Status } from './status.ts'

export type ListMyParticipationsParams = {
  /** Start date filter (ISO format) */
  from?: string
  /** Page number */
  page?: number
  /** Page size */
  size?: number
  /** Only publications with this status */
  status?: Status
  /** End date filter (ISO format) */
  to?: string
  /** Only the items whose own content was last written at or after this instant (inclusive: updatedAt >= updatedSince), compared with each item's updatedAt. An ISO-8601 instant with 'Z' or an offset, e.g. 2026-12-14T10:00:00Z; encode '+' as %2B. A date alone or a time without an offset is a 400; an empty value counts as omitted; a future instant is no error and usually yields an empty list. Narrows the list, never widens it: order and pagination are unchanged. Deleted items are not reported, except to whom the list already shows them (a team administrator, with deleted: true), and an item that leaves the caller's view is never reported: a client keeping a copy must re-read the full list from time to time. Counters, weather, thumbnails and the caller's own fields can change without updatedAt. For the next call, take the response's Date header (or the largest updatedAt received) minus a few minutes: a slow write can commit with an earlier updatedAt, and duplicates are harmless. */
  updatedSince?: string
  /** How much of each row to send. COMPACT (case-insensitive) returns media.markdown empty and media.assets trimmed to the logo, the first image and the themed thumbnails — read 'excerpt' and 'thumbnailUrl' instead, both of which are present either way. The markdown body, the attachments, the GPX and FIT files and every image past the first are dropped. Omitted, or FULL, is the previous behaviour, byte for byte. */
  view?: ListViewMode
}
