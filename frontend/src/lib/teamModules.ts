import type { TeamDetailDto } from '@/api/dto'

type TeamModules = Pick<TeamDetailDto, 'enableRides' | 'enableTrips' | 'enableRoutes'>
type PostModule = Pick<TeamDetailDto, 'enablePosts'>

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

/**
 * The kinds the home feed's selector offers (docs/LEDGER_*.md WEB-331): those at least one of the
 * given teams has the module for. Every kind while the teams are not known (an empty list): a
 * choice too many is better than a kind hidden by mistake. The kind already chosen (`current`, from
 * the URL) stays offered, so the control never shows a value it does not list.
 */
export function homeTypeFilters(
  teams: readonly (TeamModules & PostModule)[],
  current: 'all' | 'ride' | 'post' | 'trip' = 'all'
): ('all' | 'ride' | 'post' | 'trip')[] {
  const known = teams.length > 0
  const offered = (kind: 'ride' | 'post' | 'trip', has: boolean) =>
    !known || has || current === kind
  return [
    'all',
    ...(offered('ride', teams.some(hasRides)) ? (['ride'] as const) : []),
    ...(offered(
      'post',
      teams.some((team) => !!team.enablePosts)
    )
      ? (['post'] as const)
      : []),
    ...(offered('trip', teams.some(hasTrips)) ? (['trip'] as const) : []),
  ]
}
