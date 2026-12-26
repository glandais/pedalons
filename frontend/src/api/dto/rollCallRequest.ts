import type { RollCallMark } from './rollCallMark.ts'

/**
 * The ticks that changed, never the whole list: whoever is not named stays as they are, and the last write wins
 */
export interface RollCallRequest {
  /**
   * At most 200, each person once
   * @minItems 1
   * @maxItems 200
   */
  marks: RollCallMark[]
}
