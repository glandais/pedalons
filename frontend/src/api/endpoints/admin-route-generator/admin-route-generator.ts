import { useMutation } from '@tanstack/react-query'
import type {
  MutationFunction,
  QueryClient,
  UseMutationOptions,
  UseMutationResult,
} from '@tanstack/react-query'

import type {
  ErrorResponse,
  RouteGeneratorCatalogRefreshRequest,
  RouteGeneratorCatalogRefreshResponse,
  RouteGeneratorOverlayRefreshRequest,
  RouteGeneratorOverlayRefreshResponse,
} from '../../dto'

import { axiosMutator } from '../../../lib/axiosInstance.ts'
import type { ErrorType, BodyType } from '../../../lib/axiosInstance.ts'

type SecondParameter<T extends (...args: never) => unknown> = Parameters<T>[1]

/**
 * The nightly catalog pass, by hand (docs/LEDGER_*.md API-207, lot 7): for each served team (or the one given) with a start, generates its loops by bearing, distance band and ride type, and replaces the stored ones; the engine calls go in series within the pass budget. Idempotent. With dryRun the answer (200) lists the teams and their cells, calling the engine for nothing; otherwise the pass runs in the background (202, started=false when the catalog is off or a pass already runs on this instance). Its length is in the backend's log.
 * @summary Prepare the route generator's catalog now
 */
export const adminRefreshRouteGeneratorCatalog = (
  routeGeneratorCatalogRefreshRequest: BodyType<RouteGeneratorCatalogRefreshRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RouteGeneratorCatalogRefreshResponse>(
    {
      url: `/api/admin/route-generator/catalog/refresh`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: routeGeneratorCatalogRefreshRequest,
      signal,
    },
    options
  )
}

export const getAdminRefreshRouteGeneratorCatalogMutationKey = () =>
  ['adminRefreshRouteGeneratorCatalog'] as const

export const getAdminRefreshRouteGeneratorCatalogMutationOptions = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof adminRefreshRouteGeneratorCatalog>>,
    TError,
    AdminRefreshRouteGeneratorCatalogMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof adminRefreshRouteGeneratorCatalog>>,
  TError,
  AdminRefreshRouteGeneratorCatalogMutationVariables,
  TContext
> => {
  const mutationKey = getAdminRefreshRouteGeneratorCatalogMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof adminRefreshRouteGeneratorCatalog>>,
    AdminRefreshRouteGeneratorCatalogMutationVariables
  > = (props) => {
    const { data } = props ?? {}

    return adminRefreshRouteGeneratorCatalog(data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type AdminRefreshRouteGeneratorCatalogMutationResult = NonNullable<
  Awaited<ReturnType<typeof adminRefreshRouteGeneratorCatalog>>
>
export type AdminRefreshRouteGeneratorCatalogMutationBody =
  BodyType<RouteGeneratorCatalogRefreshRequest>
export type AdminRefreshRouteGeneratorCatalogMutationError = ErrorType<void | ErrorResponse>
export type AdminRefreshRouteGeneratorCatalogMutationVariables = {
  data: BodyType<RouteGeneratorCatalogRefreshRequest>
}

/**
 * The nightly catalog pass, by hand (docs/LEDGER_*.md API-207, lot 7): for each served team (or the one given) with a start, generates its loops by bearing, distance band and ride type, and replaces the stored ones; the engine calls go in series within the pass budget. Idempotent. With dryRun the answer (200) lists the teams and their cells, calling the engine for nothing; otherwise the pass runs in the background (202, started=false when the catalog is off or a pass already runs on this instance). Its length is in the backend's log.
 * @summary Prepare the route generator's catalog now
 */
export const useAdminRefreshRouteGeneratorCatalog = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof adminRefreshRouteGeneratorCatalog>>,
      TError,
      AdminRefreshRouteGeneratorCatalogMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof adminRefreshRouteGeneratorCatalog>>,
  TError,
  AdminRefreshRouteGeneratorCatalogMutationVariables,
  TContext
> => {
  return useMutation(getAdminRefreshRouteGeneratorCatalogMutationOptions(options), queryClient)
}
/**
 * The nightly pass, by hand: for each team (or the one given), compares the digest of its tracks with the one the engine holds and deposits it again when it differs, is absent, stale or about to expire (or always with force); deletes the overlay of a deleted team, or one whose planner is off. Idempotent. With dryRun the answer (200) lists what would be done; otherwise the pass runs in the background (202, started=false if one already runs on this instance). Run it with dryRun first; use force after a key rotation or a new graph.
 * @summary Prepare the teams' roads for the route generator now
 */
export const adminRefreshRouteGeneratorOverlays = (
  routeGeneratorOverlayRefreshRequest: BodyType<RouteGeneratorOverlayRefreshRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RouteGeneratorOverlayRefreshResponse>(
    {
      url: `/api/admin/route-generator/overlays/refresh`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: routeGeneratorOverlayRefreshRequest,
      signal,
    },
    options
  )
}

export const getAdminRefreshRouteGeneratorOverlaysMutationKey = () =>
  ['adminRefreshRouteGeneratorOverlays'] as const

export const getAdminRefreshRouteGeneratorOverlaysMutationOptions = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof adminRefreshRouteGeneratorOverlays>>,
    TError,
    AdminRefreshRouteGeneratorOverlaysMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof adminRefreshRouteGeneratorOverlays>>,
  TError,
  AdminRefreshRouteGeneratorOverlaysMutationVariables,
  TContext
> => {
  const mutationKey = getAdminRefreshRouteGeneratorOverlaysMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof adminRefreshRouteGeneratorOverlays>>,
    AdminRefreshRouteGeneratorOverlaysMutationVariables
  > = (props) => {
    const { data } = props ?? {}

    return adminRefreshRouteGeneratorOverlays(data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type AdminRefreshRouteGeneratorOverlaysMutationResult = NonNullable<
  Awaited<ReturnType<typeof adminRefreshRouteGeneratorOverlays>>
>
export type AdminRefreshRouteGeneratorOverlaysMutationBody =
  BodyType<RouteGeneratorOverlayRefreshRequest>
export type AdminRefreshRouteGeneratorOverlaysMutationError = ErrorType<void | ErrorResponse>
export type AdminRefreshRouteGeneratorOverlaysMutationVariables = {
  data: BodyType<RouteGeneratorOverlayRefreshRequest>
}

/**
 * The nightly pass, by hand: for each team (or the one given), compares the digest of its tracks with the one the engine holds and deposits it again when it differs, is absent, stale or about to expire (or always with force); deletes the overlay of a deleted team, or one whose planner is off. Idempotent. With dryRun the answer (200) lists what would be done; otherwise the pass runs in the background (202, started=false if one already runs on this instance). Run it with dryRun first; use force after a key rotation or a new graph.
 * @summary Prepare the teams' roads for the route generator now
 */
export const useAdminRefreshRouteGeneratorOverlays = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof adminRefreshRouteGeneratorOverlays>>,
      TError,
      AdminRefreshRouteGeneratorOverlaysMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof adminRefreshRouteGeneratorOverlays>>,
  TError,
  AdminRefreshRouteGeneratorOverlaysMutationVariables,
  TContext
> => {
  return useMutation(getAdminRefreshRouteGeneratorOverlaysMutationOptions(options), queryClient)
}
