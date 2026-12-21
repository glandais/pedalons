import { useMutation, useQuery } from '@tanstack/react-query'
import type {
  DataTag,
  DefinedInitialDataOptions,
  DefinedUseQueryResult,
  MutationFunction,
  QueryClient,
  QueryFunction,
  QueryKey,
  UndefinedInitialDataOptions,
  UseMutationOptions,
  UseMutationResult,
  UseQueryOptions,
  UseQueryResult,
} from '@tanstack/react-query'

import type {
  ErrorResponse,
  GetRouteGeneratorCatalogParams,
  RouteDto,
  RouteGeneratorCatalogResponse,
  RouteGeneratorRequest,
  RouteGeneratorResponse,
  RouteRetouchOfferDto,
  RouteRetouchRequest,
  RouteRetouchResponse,
  SaveGeneratedRouteRequest,
  SaveRetouchedRouteRequest,
} from '../../dto'

import { axiosMutator } from '../../../lib/axiosInstance.ts'
import type { ErrorType, BodyType } from '../../../lib/axiosInstance.ts'

type SecondParameter<T extends (...args: never) => unknown> = Parameters<T>[1]

const withQueryKey = <T extends object, K>(query: T, queryKey: K): T & { queryKey: K } => {
  const result = { queryKey } as T & { queryKey: K }
  for (const key of Object.keys(query)) {
    // The explicit queryKey always wins, matching the previous
    // `{ ...query, queryKey }` spread where it was set last.
    if (key === 'queryKey') continue
    Object.defineProperty(result, key, {
      enumerable: true,
      configurable: true,
      get: () => (query as Record<string, unknown>)[key],
    })
  }
  return result
}

/**
 * Proposes one to three routes, loops or one-way, from the roads a route of the team already rides (prepared every night for the generator) and the rest of the map: the cursor `discovery` goes from the team's roads only (0) to no preference (1), default 0.25. The engine is osm-route-details and covers one region for now (GENERATOR_OUT_OF_COVERAGE elsewhere); each route was checked by an independent checker of the engine and by a geometric sanity check here. Ascent and descent are computed from the fast elevation profile and are absent when it was not ready in time. Same rights as the route planner: the caller must be allowed to create routes in the team and the team must have its route planner on (ROUTE_PLANNER_DISABLED otherwise). Nothing is stored, no routing provider is called and nothing is counted, but a team whose planner quota of the month is spent is refused (PLANNER_QUOTA_REACHED, 403, scope TEAM). Failures have their own codes, all 400: GENERATOR_START_TOO_FAR and GENERATOR_END_TOO_FAR (no suitable road near), GENERATOR_DISTANCE_TOO_SHORT, GENERATOR_NETWORK_TOO_SMALL, GENERATOR_OUT_OF_COVERAGE, GENERATOR_NETWORK_NOT_READY (the team's roads are not prepared yet; discovery needs no preparation) and GENERATOR_NO_ROUTE. At most 30 requests per user in 15 minutes (ROUTE_GENERATOR_RATE_LIMITED, 429 with Retry-After); ROUTE_GENERATOR_BUSY (503) when the engine has no free slot or took too long, GENERATOR_UNAVAILABLE (503) when it is off or unreachable.
 * @summary Propose routes that favour the team's own roads
 */
export const generateRoutes = (
  teamSlug: string,
  routeGeneratorRequest: BodyType<RouteGeneratorRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RouteGeneratorResponse>(
    {
      url: `/api/teams/${teamSlug}/route-generator`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: routeGeneratorRequest,
      signal,
    },
    options
  )
}

export const getGenerateRoutesMutationKey = () => ['generateRoutes'] as const

export const getGenerateRoutesMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof generateRoutes>>,
    TError,
    GenerateRoutesMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof generateRoutes>>,
  TError,
  GenerateRoutesMutationVariables,
  TContext
> => {
  const mutationKey = getGenerateRoutesMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof generateRoutes>>,
    GenerateRoutesMutationVariables
  > = (props) => {
    const { teamSlug, data } = props ?? {}

    return generateRoutes(teamSlug, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type GenerateRoutesMutationResult = NonNullable<Awaited<ReturnType<typeof generateRoutes>>>
export type GenerateRoutesMutationBody = BodyType<RouteGeneratorRequest>
export type GenerateRoutesMutationError = ErrorType<ErrorResponse>
export type GenerateRoutesMutationVariables = {
  teamSlug: string
  data: BodyType<RouteGeneratorRequest>
}

/**
 * Proposes one to three routes, loops or one-way, from the roads a route of the team already rides (prepared every night for the generator) and the rest of the map: the cursor `discovery` goes from the team's roads only (0) to no preference (1), default 0.25. The engine is osm-route-details and covers one region for now (GENERATOR_OUT_OF_COVERAGE elsewhere); each route was checked by an independent checker of the engine and by a geometric sanity check here. Ascent and descent are computed from the fast elevation profile and are absent when it was not ready in time. Same rights as the route planner: the caller must be allowed to create routes in the team and the team must have its route planner on (ROUTE_PLANNER_DISABLED otherwise). Nothing is stored, no routing provider is called and nothing is counted, but a team whose planner quota of the month is spent is refused (PLANNER_QUOTA_REACHED, 403, scope TEAM). Failures have their own codes, all 400: GENERATOR_START_TOO_FAR and GENERATOR_END_TOO_FAR (no suitable road near), GENERATOR_DISTANCE_TOO_SHORT, GENERATOR_NETWORK_TOO_SMALL, GENERATOR_OUT_OF_COVERAGE, GENERATOR_NETWORK_NOT_READY (the team's roads are not prepared yet; discovery needs no preparation) and GENERATOR_NO_ROUTE. At most 30 requests per user in 15 minutes (ROUTE_GENERATOR_RATE_LIMITED, 429 with Retry-After); ROUTE_GENERATOR_BUSY (503) when the engine has no free slot or took too long, GENERATOR_UNAVAILABLE (503) when it is off or unreachable.
 * @summary Propose routes that favour the team's own roads
 */
export const useGenerateRoutes = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof generateRoutes>>,
      TError,
      GenerateRoutesMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof generateRoutes>>,
  TError,
  GenerateRoutesMutationVariables,
  TContext
> => {
  return useMutation(getGenerateRoutesMutationOptions(options), queryClient)
}
/**
 * Every night, for the usual start of the team (its default start place, otherwise its location), the generator prepares one loop per bearing (8), per distance band (50, 80 and 110 km by default) and per ride type (ROAD, and GRAVEL when the team rides gravel or MTB routes), kept among several generations as the one with the smallest share of the team's roads, at the default cursor: routes unlike the ones the team already rides, the team's roads first all the same. This returns those of the ride type asked (ROAD by default; MTB has none) and of the band nearest the distance asked (10 to 200 km, 50 by default). Empty when nothing is prepared: the catalog is off, the start moved since the night, a new team. Instant: nothing is computed, no engine is called, nothing is counted and there is no rate limit; the rights are those of the generation (the caller must be allowed to create routes in the team, ROUTE_PLANNER_DISABLED when the generator is off, PLANNER_QUOTA_REACHED when the team's planner quota of the month is spent). Only the team's own routes, never another team's.
 * @summary The loops the generator prepared during the night from the team's usual start
 */
export const getRouteGeneratorCatalog = (
  teamSlug: string,
  params?: GetRouteGeneratorCatalogParams,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RouteGeneratorCatalogResponse>(
    { url: `/api/teams/${teamSlug}/route-generator/catalog`, method: 'GET', params, signal },
    options
  )
}

export const getGetRouteGeneratorCatalogQueryKey = (
  teamSlug: string,
  params?: GetRouteGeneratorCatalogParams
) => {
  const queryKey = [
    `/api/teams/${teamSlug}/route-generator/catalog`,
    ...(params ? [params] : []),
  ] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof getRouteGeneratorCatalog>>,
    ErrorType<ErrorResponse>
  >
}

export const getGetRouteGeneratorCatalogQueryOptions = <
  TData = Awaited<ReturnType<typeof getRouteGeneratorCatalog>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  params?: GetRouteGeneratorCatalogParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRouteGeneratorCatalog>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getGetRouteGeneratorCatalogQueryKey(teamSlug, params)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof getRouteGeneratorCatalog>>> = ({
    signal,
  }) => getRouteGeneratorCatalog(teamSlug, params, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled: teamSlug !== null && teamSlug !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof getRouteGeneratorCatalog>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRouteGeneratorCatalog>>, TError>
  }
}

export type GetRouteGeneratorCatalogQueryResult = NonNullable<
  Awaited<ReturnType<typeof getRouteGeneratorCatalog>>
>
export type GetRouteGeneratorCatalogQueryError = ErrorType<ErrorResponse>

/**
 * Every night, for the usual start of the team (its default start place, otherwise its location), the generator prepares one loop per bearing (8), per distance band (50, 80 and 110 km by default) and per ride type (ROAD, and GRAVEL when the team rides gravel or MTB routes), kept among several generations as the one with the smallest share of the team's roads, at the default cursor: routes unlike the ones the team already rides, the team's roads first all the same. This returns those of the ride type asked (ROAD by default; MTB has none) and of the band nearest the distance asked (10 to 200 km, 50 by default). Empty when nothing is prepared: the catalog is off, the start moved since the night, a new team. Instant: nothing is computed, no engine is called, nothing is counted and there is no rate limit; the rights are those of the generation (the caller must be allowed to create routes in the team, ROUTE_PLANNER_DISABLED when the generator is off, PLANNER_QUOTA_REACHED when the team's planner quota of the month is spent). Only the team's own routes, never another team's.
 * @summary The loops the generator prepared during the night from the team's usual start
 */
export function useGetRouteGeneratorCatalog<
  TData = Awaited<ReturnType<typeof getRouteGeneratorCatalog>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  params: undefined | GetRouteGeneratorCatalogParams,
  options: {
    query: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRouteGeneratorCatalog>>, TError, TData>
    > &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRouteGeneratorCatalog>>,
          TError,
          Awaited<ReturnType<typeof getRouteGeneratorCatalog>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRouteGeneratorCatalog>>, TError>
}
/**
 * Every night, for the usual start of the team (its default start place, otherwise its location), the generator prepares one loop per bearing (8), per distance band (50, 80 and 110 km by default) and per ride type (ROAD, and GRAVEL when the team rides gravel or MTB routes), kept among several generations as the one with the smallest share of the team's roads, at the default cursor: routes unlike the ones the team already rides, the team's roads first all the same. This returns those of the ride type asked (ROAD by default; MTB has none) and of the band nearest the distance asked (10 to 200 km, 50 by default). Empty when nothing is prepared: the catalog is off, the start moved since the night, a new team. Instant: nothing is computed, no engine is called, nothing is counted and there is no rate limit; the rights are those of the generation (the caller must be allowed to create routes in the team, ROUTE_PLANNER_DISABLED when the generator is off, PLANNER_QUOTA_REACHED when the team's planner quota of the month is spent). Only the team's own routes, never another team's.
 * @summary The loops the generator prepared during the night from the team's usual start
 */
export function useGetRouteGeneratorCatalog<
  TData = Awaited<ReturnType<typeof getRouteGeneratorCatalog>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  params?: GetRouteGeneratorCatalogParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRouteGeneratorCatalog>>, TError, TData>
    > &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRouteGeneratorCatalog>>,
          TError,
          Awaited<ReturnType<typeof getRouteGeneratorCatalog>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRouteGeneratorCatalog>>, TError>
}
/**
 * Every night, for the usual start of the team (its default start place, otherwise its location), the generator prepares one loop per bearing (8), per distance band (50, 80 and 110 km by default) and per ride type (ROAD, and GRAVEL when the team rides gravel or MTB routes), kept among several generations as the one with the smallest share of the team's roads, at the default cursor: routes unlike the ones the team already rides, the team's roads first all the same. This returns those of the ride type asked (ROAD by default; MTB has none) and of the band nearest the distance asked (10 to 200 km, 50 by default). Empty when nothing is prepared: the catalog is off, the start moved since the night, a new team. Instant: nothing is computed, no engine is called, nothing is counted and there is no rate limit; the rights are those of the generation (the caller must be allowed to create routes in the team, ROUTE_PLANNER_DISABLED when the generator is off, PLANNER_QUOTA_REACHED when the team's planner quota of the month is spent). Only the team's own routes, never another team's.
 * @summary The loops the generator prepared during the night from the team's usual start
 */
export function useGetRouteGeneratorCatalog<
  TData = Awaited<ReturnType<typeof getRouteGeneratorCatalog>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  params?: GetRouteGeneratorCatalogParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRouteGeneratorCatalog>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRouteGeneratorCatalog>>, TError>
}
/**
 * Every night, for the usual start of the team (its default start place, otherwise its location), the generator prepares one loop per bearing (8), per distance band (50, 80 and 110 km by default) and per ride type (ROAD, and GRAVEL when the team rides gravel or MTB routes), kept among several generations as the one with the smallest share of the team's roads, at the default cursor: routes unlike the ones the team already rides, the team's roads first all the same. This returns those of the ride type asked (ROAD by default; MTB has none) and of the band nearest the distance asked (10 to 200 km, 50 by default). Empty when nothing is prepared: the catalog is off, the start moved since the night, a new team. Instant: nothing is computed, no engine is called, nothing is counted and there is no rate limit; the rights are those of the generation (the caller must be allowed to create routes in the team, ROUTE_PLANNER_DISABLED when the generator is off, PLANNER_QUOTA_REACHED when the team's planner quota of the month is spent). Only the team's own routes, never another team's.
 * @summary The loops the generator prepared during the night from the team's usual start
 */
export function useGetRouteGeneratorCatalog<
  TData = Awaited<ReturnType<typeof getRouteGeneratorCatalog>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  params?: GetRouteGeneratorCatalogParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRouteGeneratorCatalog>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRouteGeneratorCatalog>>, TError>
} {
  const queryOptions = getGetRouteGeneratorCatalogQueryOptions(teamSlug, params, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRouteGeneratorCatalog>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * Every night, for the usual start of the team (its default start place, otherwise its location), the generator prepares one loop per bearing (8), per distance band (50, 80 and 110 km by default) and per ride type (ROAD, and GRAVEL when the team rides gravel or MTB routes), kept among several generations as the one with the smallest share of the team's roads, at the default cursor: routes unlike the ones the team already rides, the team's roads first all the same. This returns those of the ride type asked (ROAD by default; MTB has none) and of the band nearest the distance asked (10 to 200 km, 50 by default). Empty when nothing is prepared: the catalog is off, the start moved since the night, a new team. Instant: nothing is computed, no engine is called, nothing is counted and there is no rate limit; the rights are those of the generation (the caller must be allowed to create routes in the team, ROUTE_PLANNER_DISABLED when the generator is off, PLANNER_QUOTA_REACHED when the team's planner quota of the month is spent). Only the team's own routes, never another team's.
 * @summary The loops the generator prepared during the night from the team's usual start
 */
export const prefetchGetRouteGeneratorCatalogQuery = async <
  TData = Awaited<ReturnType<typeof getRouteGeneratorCatalog>>,
  TError = ErrorType<ErrorResponse>,
>(
  queryClient: QueryClient,
  teamSlug: string,
  params?: GetRouteGeneratorCatalogParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRouteGeneratorCatalog>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getGetRouteGeneratorCatalogQueryOptions(teamSlug, params, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * The body carries the request of generateRoutes and the fingerprint of the chosen candidate. The server computes the generation again, which costs one request of the shared window of 30 per 15 minutes and the time of a generation, and saves the proposal whose fingerprint matches as a new route. Otherwise 409 ROUTE_PROPOSAL_CHANGED and nothing is stored (the team's roads prepared again in the night, a new engine, an unpaved share searched for in limited time). The save counts one planner save of the team, like the site's (PLANNER_QUOTA_REACHED, 403, scope TEAM, once the quota is spent). Visibility defaults to TEAM in a private team and PUBLIC_UNLISTED otherwise. Same rights as createRoute; the failures of generateRoutes apply.
 * @summary Save a proposal of the generator as a route
 */
export const saveGeneratedRoute = (
  teamSlug: string,
  saveGeneratedRouteRequest: BodyType<SaveGeneratedRouteRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RouteDto>(
    {
      url: `/api/teams/${teamSlug}/route-generator/routes`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: saveGeneratedRouteRequest,
      signal,
    },
    options
  )
}

export const getSaveGeneratedRouteMutationKey = () => ['saveGeneratedRoute'] as const

export const getSaveGeneratedRouteMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof saveGeneratedRoute>>,
    TError,
    SaveGeneratedRouteMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof saveGeneratedRoute>>,
  TError,
  SaveGeneratedRouteMutationVariables,
  TContext
> => {
  const mutationKey = getSaveGeneratedRouteMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof saveGeneratedRoute>>,
    SaveGeneratedRouteMutationVariables
  > = (props) => {
    const { teamSlug, data } = props ?? {}

    return saveGeneratedRoute(teamSlug, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type SaveGeneratedRouteMutationResult = NonNullable<
  Awaited<ReturnType<typeof saveGeneratedRoute>>
>
export type SaveGeneratedRouteMutationBody = BodyType<SaveGeneratedRouteRequest>
export type SaveGeneratedRouteMutationError = ErrorType<ErrorResponse>
export type SaveGeneratedRouteMutationVariables = {
  teamSlug: string
  data: BodyType<SaveGeneratedRouteRequest>
}

/**
 * The body carries the request of generateRoutes and the fingerprint of the chosen candidate. The server computes the generation again, which costs one request of the shared window of 30 per 15 minutes and the time of a generation, and saves the proposal whose fingerprint matches as a new route. Otherwise 409 ROUTE_PROPOSAL_CHANGED and nothing is stored (the team's roads prepared again in the night, a new engine, an unpaved share searched for in limited time). The save counts one planner save of the team, like the site's (PLANNER_QUOTA_REACHED, 403, scope TEAM, once the quota is spent). Visibility defaults to TEAM in a private team and PUBLIC_UNLISTED otherwise. Same rights as createRoute; the failures of generateRoutes apply.
 * @summary Save a proposal of the generator as a route
 */
export const useSaveGeneratedRoute = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof saveGeneratedRoute>>,
      TError,
      SaveGeneratedRouteMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof saveGeneratedRoute>>,
  TError,
  SaveGeneratedRouteMutationVariables,
  TContext
> => {
  return useMutation(getSaveGeneratedRouteMutationOptions(options), queryClient)
}
/**
 * Proposes one to three routes that change ONE stretch of the saved route and keep the rest as it was drawn, by asking the route generator's engine (osm-route-details): `targetDistanceKm` aims at a total distance (within the offer's bounds, 30 percent of the route at most), `end` moves the finish (a point, or a place of the team); exactly one of the two. Each proposal carries the whole polyline and the indices of the stretch that changed. Ascent and descent come from the same profile for the original (`originalAscentM`) and the proposals. Nothing is stored and nothing is counted: the proposal is opened in the planner as a new route, and its save counts. A team whose planner quota of the month is spent is refused (PLANNER_QUOTA_REACHED, 403, scope TEAM). Same rights as the route planner plus reading the route; the route's street edges must be computed for its current track (ROUTE_RETOUCH_NOT_READY otherwise: nothing is computed on the fly). Refusals are answers, all 400: ROUTE_RETOUCH_NO_SHORTER (shortening fails about four times in ten, a normal case), ROUTE_RETOUCH_NO_PROPOSAL, ROUTE_RETOUCH_ORDER_ANOMALY (about one track in twenty), ROUTE_RETOUCH_CHANGE_TOO_SMALL, ROUTE_RETOUCH_CHANGE_TOO_LARGE, ROUTE_RETOUCH_END_UNREACHABLE, ROUTE_RETOUCH_UNSUPPORTED, ROUTE_RETOUCH_NOT_READY, GENERATOR_END_TOO_FAR, GENERATOR_OUT_OF_COVERAGE. The 30 requests per 15 minutes of the route generator are shared (ROUTE_GENERATOR_RATE_LIMITED, 429 with Retry-After); ROUTE_GENERATOR_BUSY (503), GENERATOR_UNAVAILABLE (503, also when the engine does not announce route edits: nothing is sent to it).
 * @summary Propose changes to a saved route: a total distance, or a new finish
 */
export const retouchRoute = (
  teamSlug: string,
  routeSlug: string,
  routeRetouchRequest: BodyType<RouteRetouchRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RouteRetouchResponse>(
    {
      url: `/api/teams/${teamSlug}/routes/${routeSlug}/retouch`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: routeRetouchRequest,
      signal,
    },
    options
  )
}

export const getRetouchRouteMutationKey = () => ['retouchRoute'] as const

export const getRetouchRouteMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof retouchRoute>>,
    TError,
    RetouchRouteMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof retouchRoute>>,
  TError,
  RetouchRouteMutationVariables,
  TContext
> => {
  const mutationKey = getRetouchRouteMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof retouchRoute>>,
    RetouchRouteMutationVariables
  > = (props) => {
    const { teamSlug, routeSlug, data } = props ?? {}

    return retouchRoute(teamSlug, routeSlug, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type RetouchRouteMutationResult = NonNullable<Awaited<ReturnType<typeof retouchRoute>>>
export type RetouchRouteMutationBody = BodyType<RouteRetouchRequest>
export type RetouchRouteMutationError = ErrorType<ErrorResponse>
export type RetouchRouteMutationVariables = {
  teamSlug: string
  routeSlug: string
  data: BodyType<RouteRetouchRequest>
}

/**
 * Proposes one to three routes that change ONE stretch of the saved route and keep the rest as it was drawn, by asking the route generator's engine (osm-route-details): `targetDistanceKm` aims at a total distance (within the offer's bounds, 30 percent of the route at most), `end` moves the finish (a point, or a place of the team); exactly one of the two. Each proposal carries the whole polyline and the indices of the stretch that changed. Ascent and descent come from the same profile for the original (`originalAscentM`) and the proposals. Nothing is stored and nothing is counted: the proposal is opened in the planner as a new route, and its save counts. A team whose planner quota of the month is spent is refused (PLANNER_QUOTA_REACHED, 403, scope TEAM). Same rights as the route planner plus reading the route; the route's street edges must be computed for its current track (ROUTE_RETOUCH_NOT_READY otherwise: nothing is computed on the fly). Refusals are answers, all 400: ROUTE_RETOUCH_NO_SHORTER (shortening fails about four times in ten, a normal case), ROUTE_RETOUCH_NO_PROPOSAL, ROUTE_RETOUCH_ORDER_ANOMALY (about one track in twenty), ROUTE_RETOUCH_CHANGE_TOO_SMALL, ROUTE_RETOUCH_CHANGE_TOO_LARGE, ROUTE_RETOUCH_END_UNREACHABLE, ROUTE_RETOUCH_UNSUPPORTED, ROUTE_RETOUCH_NOT_READY, GENERATOR_END_TOO_FAR, GENERATOR_OUT_OF_COVERAGE. The 30 requests per 15 minutes of the route generator are shared (ROUTE_GENERATOR_RATE_LIMITED, 429 with Retry-After); ROUTE_GENERATOR_BUSY (503), GENERATOR_UNAVAILABLE (503, also when the engine does not announce route edits: nothing is sent to it).
 * @summary Propose changes to a saved route: a total distance, or a new finish
 */
export const useRetouchRoute = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof retouchRoute>>,
      TError,
      RetouchRouteMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof retouchRoute>>,
  TError,
  RetouchRouteMutationVariables,
  TContext
> => {
  return useMutation(getRetouchRouteMutationOptions(options), queryClient)
}
/**
 * Answers 200 whatever the outcome: `available` and, when not, `unavailableReason` (NOT_ALLOWED and ENGINE_UNAVAILABLE and UNSUPPORTED: show nothing; NOT_READY: the route's analysis is not finished, show the action disabled). The offer comes from the engine's capabilities (a generator engine that cannot edit offers nothing) and from the head of the route's stored documents: nothing is computed, the engine is not called and no request is counted. The route must be readable by the caller (404 otherwise).
 * @summary Whether a route can be retouched by the caller, and within which bounds
 */
export const getRouteRetouchOffer = (
  teamSlug: string,
  routeSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RouteRetouchOfferDto>(
    { url: `/api/teams/${teamSlug}/routes/${routeSlug}/retouch`, method: 'GET', signal },
    options
  )
}

export const getGetRouteRetouchOfferQueryKey = (teamSlug: string, routeSlug: string) => {
  const queryKey = [`/api/teams/${teamSlug}/routes/${routeSlug}/retouch`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof getRouteRetouchOffer>>,
    ErrorType<ErrorResponse | void>
  >
}

export const getGetRouteRetouchOfferQueryOptions = <
  TData = Awaited<ReturnType<typeof getRouteRetouchOffer>>,
  TError = ErrorType<ErrorResponse | void>,
>(
  teamSlug: string,
  routeSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRouteRetouchOffer>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getGetRouteRetouchOfferQueryKey(teamSlug, routeSlug)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof getRouteRetouchOffer>>> = ({ signal }) =>
    getRouteRetouchOffer(teamSlug, routeSlug, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled:
      teamSlug !== null && teamSlug !== undefined && routeSlug !== null && routeSlug !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof getRouteRetouchOffer>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRouteRetouchOffer>>, TError>
  }
}

export type GetRouteRetouchOfferQueryResult = NonNullable<
  Awaited<ReturnType<typeof getRouteRetouchOffer>>
>
export type GetRouteRetouchOfferQueryError = ErrorType<ErrorResponse | void>

/**
 * Answers 200 whatever the outcome: `available` and, when not, `unavailableReason` (NOT_ALLOWED and ENGINE_UNAVAILABLE and UNSUPPORTED: show nothing; NOT_READY: the route's analysis is not finished, show the action disabled). The offer comes from the engine's capabilities (a generator engine that cannot edit offers nothing) and from the head of the route's stored documents: nothing is computed, the engine is not called and no request is counted. The route must be readable by the caller (404 otherwise).
 * @summary Whether a route can be retouched by the caller, and within which bounds
 */
export function useGetRouteRetouchOffer<
  TData = Awaited<ReturnType<typeof getRouteRetouchOffer>>,
  TError = ErrorType<ErrorResponse | void>,
>(
  teamSlug: string,
  routeSlug: string,
  options: {
    query: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRouteRetouchOffer>>, TError, TData>
    > &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRouteRetouchOffer>>,
          TError,
          Awaited<ReturnType<typeof getRouteRetouchOffer>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRouteRetouchOffer>>, TError>
}
/**
 * Answers 200 whatever the outcome: `available` and, when not, `unavailableReason` (NOT_ALLOWED and ENGINE_UNAVAILABLE and UNSUPPORTED: show nothing; NOT_READY: the route's analysis is not finished, show the action disabled). The offer comes from the engine's capabilities (a generator engine that cannot edit offers nothing) and from the head of the route's stored documents: nothing is computed, the engine is not called and no request is counted. The route must be readable by the caller (404 otherwise).
 * @summary Whether a route can be retouched by the caller, and within which bounds
 */
export function useGetRouteRetouchOffer<
  TData = Awaited<ReturnType<typeof getRouteRetouchOffer>>,
  TError = ErrorType<ErrorResponse | void>,
>(
  teamSlug: string,
  routeSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRouteRetouchOffer>>, TError, TData>
    > &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRouteRetouchOffer>>,
          TError,
          Awaited<ReturnType<typeof getRouteRetouchOffer>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRouteRetouchOffer>>, TError>
}
/**
 * Answers 200 whatever the outcome: `available` and, when not, `unavailableReason` (NOT_ALLOWED and ENGINE_UNAVAILABLE and UNSUPPORTED: show nothing; NOT_READY: the route's analysis is not finished, show the action disabled). The offer comes from the engine's capabilities (a generator engine that cannot edit offers nothing) and from the head of the route's stored documents: nothing is computed, the engine is not called and no request is counted. The route must be readable by the caller (404 otherwise).
 * @summary Whether a route can be retouched by the caller, and within which bounds
 */
export function useGetRouteRetouchOffer<
  TData = Awaited<ReturnType<typeof getRouteRetouchOffer>>,
  TError = ErrorType<ErrorResponse | void>,
>(
  teamSlug: string,
  routeSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRouteRetouchOffer>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRouteRetouchOffer>>, TError>
}
/**
 * Answers 200 whatever the outcome: `available` and, when not, `unavailableReason` (NOT_ALLOWED and ENGINE_UNAVAILABLE and UNSUPPORTED: show nothing; NOT_READY: the route's analysis is not finished, show the action disabled). The offer comes from the engine's capabilities (a generator engine that cannot edit offers nothing) and from the head of the route's stored documents: nothing is computed, the engine is not called and no request is counted. The route must be readable by the caller (404 otherwise).
 * @summary Whether a route can be retouched by the caller, and within which bounds
 */
export function useGetRouteRetouchOffer<
  TData = Awaited<ReturnType<typeof getRouteRetouchOffer>>,
  TError = ErrorType<ErrorResponse | void>,
>(
  teamSlug: string,
  routeSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRouteRetouchOffer>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRouteRetouchOffer>>, TError>
} {
  const queryOptions = getGetRouteRetouchOfferQueryOptions(teamSlug, routeSlug, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRouteRetouchOffer>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * Answers 200 whatever the outcome: `available` and, when not, `unavailableReason` (NOT_ALLOWED and ENGINE_UNAVAILABLE and UNSUPPORTED: show nothing; NOT_READY: the route's analysis is not finished, show the action disabled). The offer comes from the engine's capabilities (a generator engine that cannot edit offers nothing) and from the head of the route's stored documents: nothing is computed, the engine is not called and no request is counted. The route must be readable by the caller (404 otherwise).
 * @summary Whether a route can be retouched by the caller, and within which bounds
 */
export const prefetchGetRouteRetouchOfferQuery = async <
  TData = Awaited<ReturnType<typeof getRouteRetouchOffer>>,
  TError = ErrorType<ErrorResponse | void>,
>(
  queryClient: QueryClient,
  teamSlug: string,
  routeSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRouteRetouchOffer>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getGetRouteRetouchOfferQueryOptions(teamSlug, routeSlug, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * The body carries the request of retouchRoute and the fingerprint of the chosen candidate. The server computes the retouch again, which costs one request of the shared window of 30 per 15 minutes and the time of a generation, and saves the proposal whose fingerprint matches as a new route. Otherwise 409 ROUTE_PROPOSAL_CHANGED and nothing is stored (the team's roads prepared again in the night, a new engine, an unpaved share searched for in limited time). The save counts one planner save of the team, like the site's (PLANNER_QUOTA_REACHED, 403, scope TEAM, once the quota is spent). Visibility defaults to TEAM in a private team or when the original is TEAM, and PUBLIC_UNLISTED otherwise. The route is a variant of the original, which is left unchanged. Same rights as createRoute; the failures of retouchRoute apply.
 * @summary Save a proposal of a retouch as a new route, a variant of the original
 */
export const saveRetouchedRoute = (
  teamSlug: string,
  routeSlug: string,
  saveRetouchedRouteRequest: BodyType<SaveRetouchedRouteRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RouteDto>(
    {
      url: `/api/teams/${teamSlug}/routes/${routeSlug}/retouch/routes`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: saveRetouchedRouteRequest,
      signal,
    },
    options
  )
}

export const getSaveRetouchedRouteMutationKey = () => ['saveRetouchedRoute'] as const

export const getSaveRetouchedRouteMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof saveRetouchedRoute>>,
    TError,
    SaveRetouchedRouteMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof saveRetouchedRoute>>,
  TError,
  SaveRetouchedRouteMutationVariables,
  TContext
> => {
  const mutationKey = getSaveRetouchedRouteMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof saveRetouchedRoute>>,
    SaveRetouchedRouteMutationVariables
  > = (props) => {
    const { teamSlug, routeSlug, data } = props ?? {}

    return saveRetouchedRoute(teamSlug, routeSlug, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type SaveRetouchedRouteMutationResult = NonNullable<
  Awaited<ReturnType<typeof saveRetouchedRoute>>
>
export type SaveRetouchedRouteMutationBody = BodyType<SaveRetouchedRouteRequest>
export type SaveRetouchedRouteMutationError = ErrorType<ErrorResponse>
export type SaveRetouchedRouteMutationVariables = {
  teamSlug: string
  routeSlug: string
  data: BodyType<SaveRetouchedRouteRequest>
}

/**
 * The body carries the request of retouchRoute and the fingerprint of the chosen candidate. The server computes the retouch again, which costs one request of the shared window of 30 per 15 minutes and the time of a generation, and saves the proposal whose fingerprint matches as a new route. Otherwise 409 ROUTE_PROPOSAL_CHANGED and nothing is stored (the team's roads prepared again in the night, a new engine, an unpaved share searched for in limited time). The save counts one planner save of the team, like the site's (PLANNER_QUOTA_REACHED, 403, scope TEAM, once the quota is spent). Visibility defaults to TEAM in a private team or when the original is TEAM, and PUBLIC_UNLISTED otherwise. The route is a variant of the original, which is left unchanged. Same rights as createRoute; the failures of retouchRoute apply.
 * @summary Save a proposal of a retouch as a new route, a variant of the original
 */
export const useSaveRetouchedRoute = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof saveRetouchedRoute>>,
      TError,
      SaveRetouchedRouteMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof saveRetouchedRoute>>,
  TError,
  SaveRetouchedRouteMutationVariables,
  TContext
> => {
  return useMutation(getSaveRetouchedRouteMutationOptions(options), queryClient)
}
