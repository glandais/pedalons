import type { TeamDetailDto } from '@/api/dto'

type TeamModules = Pick<TeamDetailDto, 'enableRides' | 'enableTrips' | 'enableRoutes'>

/**
 * Which dated sections a team has (docs/LEDGER_*.md WEB-332): a ride or a trip needs the routes too,
 * as the API requires (`TeamEntityRepository` refuses one without them). The other modules are one
 * flag each, read directly on the team.
 */
export function hasRides(team: TeamModules): boolean {
  return !!team.enableRides && !!team.enableRoutes
}

/** See {@link hasRides}. */
export function hasTrips(team: TeamModules): boolean {
  return !!team.enableTrips && !!team.enableRoutes
}

/** The agenda holds rides and trips: a team with neither has none. */
export function hasAgenda(team: TeamModules): boolean {
  return hasRides(team) || hasTrips(team)
}
