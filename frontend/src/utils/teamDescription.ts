import type { TeamDetailDto } from '@/api/dto'

/** Whether the team wrote a description at all. */
export function hasTeamDescription(team: TeamDetailDto): boolean {
  return !!team.about?.markdown?.trim()
}
