export type ListMessagesParams = {
  /** The messages before this place (seq); ignored with sinceRev */
  beforeSeq?: number
  /** The rev of the last answer: what changed since */
  sinceRev?: number
}
