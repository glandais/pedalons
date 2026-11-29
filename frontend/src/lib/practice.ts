import { RouteGeneratorType, RouterProfile, SurfaceType, type Practice } from '@/api/dto'

/**
 * What a group's practice (`Practice`: road, gravel, MTB) presets in the ride form's route menu:
 * the surfaces the picker filters on, the generator's type, the planner's routing profile.
 * One table per target so a new practice fails the typecheck until each is filled
 * (docs/LEDGER_*.md WEB-232, plan `2026-11-29-sortie-choix-du-parcours.md` §9).
 */

const SURFACES = {
  ROAD: [SurfaceType.ROAD],
  GRAVEL: [SurfaceType.GRAVEL, SurfaceType.MIXED],
  MTB: [SurfaceType.MTB],
} as const satisfies Record<Practice, readonly SurfaceType[]>

const SURFACE = {
  ROAD: SurfaceType.ROAD,
  GRAVEL: SurfaceType.GRAVEL,
  MTB: SurfaceType.MTB,
} as const satisfies Record<Practice, SurfaceType>

const GENERATOR = {
  ROAD: RouteGeneratorType.ROAD,
  GRAVEL: RouteGeneratorType.GRAVEL,
  MTB: RouteGeneratorType.MTB,
} as const satisfies Record<Practice, RouteGeneratorType>

const ROUTER = {
  ROAD: RouterProfile.FASTBIKE,
  GRAVEL: RouterProfile.GRAVEL,
  MTB: RouterProfile.MTB,
} as const satisfies Record<Practice, RouterProfile>

/** The surfaces the route picker is preset to: « gravel » takes gravel and mixed. */
export function practiceSurfaces(practice: Practice): SurfaceType[] {
  return [...SURFACES[practice]]
}

/** The surface a route drawn or retouched for this practice is given. */
export function practiceSurfaceType(practice: Practice): SurfaceType {
  return SURFACE[practice]
}

/** The route generator's type of the same name. */
export function practiceGeneratorType(practice: Practice): RouteGeneratorType {
  return GENERATOR[practice]
}

/** The planner's routing profile: road rides use the fast-bike profile. */
export function practiceRouterProfile(practice: Practice): RouterProfile {
  return ROUTER[practice]
}
