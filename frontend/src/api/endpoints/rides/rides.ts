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
  GetRideParticipantsParams,
  ParticipantListResponse,
  PushReachDto,
  RideDto,
  RideGroupStoryDto,
  RideMessageAnswer,
  RideMessageRequest,
  RideParticipationDto,
  RideRequest,
  RideStoriesResponse,
  RideStoryRequest,
  RideWeatherDto,
  RollCallDto,
  RollCallRequest,
  SlugChangeRequest,
  StatusChangeRequest,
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
 * Create a new ride with optional groups
 * @summary Create ride
 * @param teamSlug Team URL slug
 */
export const createRide = (
  teamSlug: string,
  rideRequest: BodyType<RideRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RideDto>(
    {
      url: `/api/teams/${teamSlug}/rides`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: rideRequest,
      signal,
    },
    options
  )
}

export const getCreateRideMutationKey = () => ['createRide'] as const

export const getCreateRideMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof createRide>>,
    TError,
    CreateRideMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof createRide>>,
  TError,
  CreateRideMutationVariables,
  TContext
> => {
  const mutationKey = getCreateRideMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof createRide>>,
    CreateRideMutationVariables
  > = (props) => {
    const { teamSlug, data } = props ?? {}

    return createRide(teamSlug, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type CreateRideMutationResult = NonNullable<Awaited<ReturnType<typeof createRide>>>
export type CreateRideMutationBody = BodyType<RideRequest>
export type CreateRideMutationError = ErrorType<ErrorResponse>
export type CreateRideMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  data: BodyType<RideRequest>
}

/**
 * Create a new ride with optional groups
 * @summary Create ride
 */
export const useCreateRide = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof createRide>>,
      TError,
      CreateRideMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof createRide>>,
  TError,
  CreateRideMutationVariables,
  TContext
> => {
  return useMutation(getCreateRideMutationOptions(options), queryClient)
}
/**
 * Update ride information. Requires organizer permissions.
 * @summary Update ride
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const updateRide = (
  teamSlug: string,
  rideSlug: string,
  rideRequest: BodyType<RideRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RideDto>(
    {
      url: `/api/teams/${teamSlug}/rides/${rideSlug}`,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      data: rideRequest,
      signal,
    },
    options
  )
}

export const getUpdateRideMutationKey = () => ['updateRide'] as const

export const getUpdateRideMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof updateRide>>,
    TError,
    UpdateRideMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof updateRide>>,
  TError,
  UpdateRideMutationVariables,
  TContext
> => {
  const mutationKey = getUpdateRideMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof updateRide>>,
    UpdateRideMutationVariables
  > = (props) => {
    const { teamSlug, rideSlug, data } = props ?? {}

    return updateRide(teamSlug, rideSlug, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type UpdateRideMutationResult = NonNullable<Awaited<ReturnType<typeof updateRide>>>
export type UpdateRideMutationBody = BodyType<RideRequest>
export type UpdateRideMutationError = ErrorType<ErrorResponse>
export type UpdateRideMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  /** Ride URL slug */
  rideSlug: string
  data: BodyType<RideRequest>
}

/**
 * Update ride information. Requires organizer permissions.
 * @summary Update ride
 */
export const useUpdateRide = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof updateRide>>,
      TError,
      UpdateRideMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof updateRide>>,
  TError,
  UpdateRideMutationVariables,
  TContext
> => {
  return useMutation(getUpdateRideMutationOptions(options), queryClient)
}
/**
 * Get detailed ride information including groups
 * @summary Get ride details
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const getRide = (
  teamSlug: string,
  rideSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RideDto>(
    { url: `/api/teams/${teamSlug}/rides/${rideSlug}`, method: 'GET', signal },
    options
  )
}

export const getGetRideQueryKey = (teamSlug: string, rideSlug: string) => {
  const queryKey = [`/api/teams/${teamSlug}/rides/${rideSlug}`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof getRide>>,
    ErrorType<ErrorResponse>
  >
}

export const getGetRideQueryOptions = <
  TData = Awaited<ReturnType<typeof getRide>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRide>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getGetRideQueryKey(teamSlug, rideSlug)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof getRide>>> = ({ signal }) =>
    getRide(teamSlug, rideSlug, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled:
      teamSlug !== null && teamSlug !== undefined && rideSlug !== null && rideSlug !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof getRide>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRide>>, TError>
  }
}

export type GetRideQueryResult = NonNullable<Awaited<ReturnType<typeof getRide>>>
export type GetRideQueryError = ErrorType<ErrorResponse>

/**
 * Get detailed ride information including groups
 * @summary Get ride details
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRide<
  TData = Awaited<ReturnType<typeof getRide>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRide>>, TError, TData>> &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRide>>,
          TError,
          Awaited<ReturnType<typeof getRide>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRide>>, TError>
}
/**
 * Get detailed ride information including groups
 * @summary Get ride details
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRide<
  TData = Awaited<ReturnType<typeof getRide>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRide>>, TError, TData>> &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRide>>,
          TError,
          Awaited<ReturnType<typeof getRide>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRide>>, TError>
}
/**
 * Get detailed ride information including groups
 * @summary Get ride details
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRide<
  TData = Awaited<ReturnType<typeof getRide>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRide>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRide>>, TError>
}
/**
 * Get detailed ride information including groups
 * @summary Get ride details
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRide<
  TData = Awaited<ReturnType<typeof getRide>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRide>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRide>>, TError>
} {
  const queryOptions = getGetRideQueryOptions(teamSlug, rideSlug, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRide>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * Get detailed ride information including groups
 * @summary Get ride details
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const prefetchGetRideQuery = async <
  TData = Awaited<ReturnType<typeof getRide>>,
  TError = ErrorType<ErrorResponse>,
>(
  queryClient: QueryClient,
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRide>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getGetRideQueryOptions(teamSlug, rideSlug, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * Soft delete a ride. Requires organizer permissions.
 * @summary Delete ride
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const deleteRide = (
  teamSlug: string,
  rideSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<void>(
    { url: `/api/teams/${teamSlug}/rides/${rideSlug}`, method: 'DELETE', signal },
    options
  )
}

export const getDeleteRideMutationKey = () => ['deleteRide'] as const

export const getDeleteRideMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof deleteRide>>,
    TError,
    DeleteRideMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof deleteRide>>,
  TError,
  DeleteRideMutationVariables,
  TContext
> => {
  const mutationKey = getDeleteRideMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof deleteRide>>,
    DeleteRideMutationVariables
  > = (props) => {
    const { teamSlug, rideSlug } = props ?? {}

    return deleteRide(teamSlug, rideSlug, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type DeleteRideMutationResult = NonNullable<Awaited<ReturnType<typeof deleteRide>>>

export type DeleteRideMutationError = ErrorType<ErrorResponse>
export type DeleteRideMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  /** Ride URL slug */
  rideSlug: string
}

/**
 * Soft delete a ride. Requires organizer permissions.
 * @summary Delete ride
 */
export const useDeleteRide = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof deleteRide>>,
      TError,
      DeleteRideMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof deleteRide>>,
  TError,
  DeleteRideMutationVariables,
  TContext
> => {
  return useMutation(getDeleteRideMutationOptions(options), queryClient)
}
/**
 * How many of the people a cancellation would notify (registered members whose group has not left, the caller left out) can get it as a push notification. A number only, rounded down to ten; none when it could point at someone, or once the group of someone registered has left. Zero people for a ride that is not published. Requires the right to edit the ride. Since 23.7.0.
 * @summary Who a cancellation can reach by push, counted
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const getRideCancellationReach = (
  teamSlug: string,
  rideSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<PushReachDto>(
    { url: `/api/teams/${teamSlug}/rides/${rideSlug}/cancellation-reach`, method: 'GET', signal },
    options
  )
}

export const getGetRideCancellationReachQueryKey = (teamSlug: string, rideSlug: string) => {
  const queryKey = [`/api/teams/${teamSlug}/rides/${rideSlug}/cancellation-reach`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof getRideCancellationReach>>,
    ErrorType<ErrorResponse>
  >
}

export const getGetRideCancellationReachQueryOptions = <
  TData = Awaited<ReturnType<typeof getRideCancellationReach>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRideCancellationReach>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getGetRideCancellationReachQueryKey(teamSlug, rideSlug)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof getRideCancellationReach>>> = ({
    signal,
  }) => getRideCancellationReach(teamSlug, rideSlug, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled:
      teamSlug !== null && teamSlug !== undefined && rideSlug !== null && rideSlug !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof getRideCancellationReach>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideCancellationReach>>, TError>
  }
}

export type GetRideCancellationReachQueryResult = NonNullable<
  Awaited<ReturnType<typeof getRideCancellationReach>>
>
export type GetRideCancellationReachQueryError = ErrorType<ErrorResponse>

/**
 * How many of the people a cancellation would notify (registered members whose group has not left, the caller left out) can get it as a push notification. A number only, rounded down to ten; none when it could point at someone, or once the group of someone registered has left. Zero people for a ride that is not published. Requires the right to edit the ride. Since 23.7.0.
 * @summary Who a cancellation can reach by push, counted
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideCancellationReach<
  TData = Awaited<ReturnType<typeof getRideCancellationReach>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options: {
    query: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRideCancellationReach>>, TError, TData>
    > &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRideCancellationReach>>,
          TError,
          Awaited<ReturnType<typeof getRideCancellationReach>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideCancellationReach>>, TError>
}
/**
 * How many of the people a cancellation would notify (registered members whose group has not left, the caller left out) can get it as a push notification. A number only, rounded down to ten; none when it could point at someone, or once the group of someone registered has left. Zero people for a ride that is not published. Requires the right to edit the ride. Since 23.7.0.
 * @summary Who a cancellation can reach by push, counted
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideCancellationReach<
  TData = Awaited<ReturnType<typeof getRideCancellationReach>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRideCancellationReach>>, TError, TData>
    > &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRideCancellationReach>>,
          TError,
          Awaited<ReturnType<typeof getRideCancellationReach>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideCancellationReach>>, TError>
}
/**
 * How many of the people a cancellation would notify (registered members whose group has not left, the caller left out) can get it as a push notification. A number only, rounded down to ten; none when it could point at someone, or once the group of someone registered has left. Zero people for a ride that is not published. Requires the right to edit the ride. Since 23.7.0.
 * @summary Who a cancellation can reach by push, counted
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideCancellationReach<
  TData = Awaited<ReturnType<typeof getRideCancellationReach>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRideCancellationReach>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideCancellationReach>>, TError>
}
/**
 * How many of the people a cancellation would notify (registered members whose group has not left, the caller left out) can get it as a push notification. A number only, rounded down to ten; none when it could point at someone, or once the group of someone registered has left. Zero people for a ride that is not published. Requires the right to edit the ride. Since 23.7.0.
 * @summary Who a cancellation can reach by push, counted
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideCancellationReach<
  TData = Awaited<ReturnType<typeof getRideCancellationReach>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRideCancellationReach>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideCancellationReach>>, TError>
} {
  const queryOptions = getGetRideCancellationReachQueryOptions(teamSlug, rideSlug, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideCancellationReach>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * How many of the people a cancellation would notify (registered members whose group has not left, the caller left out) can get it as a push notification. A number only, rounded down to ten; none when it could point at someone, or once the group of someone registered has left. Zero people for a ride that is not published. Requires the right to edit the ride. Since 23.7.0.
 * @summary Who a cancellation can reach by push, counted
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const prefetchGetRideCancellationReachQuery = async <
  TData = Awaited<ReturnType<typeof getRideCancellationReach>>,
  TError = ErrorType<ErrorResponse>,
>(
  queryClient: QueryClient,
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRideCancellationReach>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getGetRideCancellationReachQueryOptions(teamSlug, rideSlug, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * Join a ride group
 * @summary Join ride group
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 * @param groupId Group ID (TSID)
 */
export const joinGroup = (
  teamSlug: string,
  rideSlug: string,
  groupId: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RideParticipationDto>(
    {
      url: `/api/teams/${teamSlug}/rides/${rideSlug}/groups/${groupId}/join`,
      method: 'POST',
      signal,
    },
    options
  )
}

export const getJoinGroupMutationKey = () => ['joinGroup'] as const

export const getJoinGroupMutationOptions = <
  TError = ErrorType<ErrorResponse | void>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof joinGroup>>,
    TError,
    JoinGroupMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof joinGroup>>,
  TError,
  JoinGroupMutationVariables,
  TContext
> => {
  const mutationKey = getJoinGroupMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof joinGroup>>,
    JoinGroupMutationVariables
  > = (props) => {
    const { teamSlug, rideSlug, groupId } = props ?? {}

    return joinGroup(teamSlug, rideSlug, groupId, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type JoinGroupMutationResult = NonNullable<Awaited<ReturnType<typeof joinGroup>>>

export type JoinGroupMutationError = ErrorType<ErrorResponse | void>
export type JoinGroupMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  /** Ride URL slug */
  rideSlug: string
  /** Group ID (TSID) */
  groupId: string
}

/**
 * Join a ride group
 * @summary Join ride group
 */
export const useJoinGroup = <TError = ErrorType<ErrorResponse | void>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof joinGroup>>,
      TError,
      JoinGroupMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof joinGroup>>,
  TError,
  JoinGroupMutationVariables,
  TContext
> => {
  return useMutation(getJoinGroupMutationOptions(options), queryClient)
}
/**
 * Leave a ride group
 * @summary Leave ride group
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 * @param groupId Group ID (TSID)
 */
export const leaveGroup = (
  teamSlug: string,
  rideSlug: string,
  groupId: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<void>(
    {
      url: `/api/teams/${teamSlug}/rides/${rideSlug}/groups/${groupId}/leave`,
      method: 'POST',
      signal,
    },
    options
  )
}

export const getLeaveGroupMutationKey = () => ['leaveGroup'] as const

export const getLeaveGroupMutationOptions = <
  TError = ErrorType<ErrorResponse | void>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof leaveGroup>>,
    TError,
    LeaveGroupMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof leaveGroup>>,
  TError,
  LeaveGroupMutationVariables,
  TContext
> => {
  const mutationKey = getLeaveGroupMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof leaveGroup>>,
    LeaveGroupMutationVariables
  > = (props) => {
    const { teamSlug, rideSlug, groupId } = props ?? {}

    return leaveGroup(teamSlug, rideSlug, groupId, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type LeaveGroupMutationResult = NonNullable<Awaited<ReturnType<typeof leaveGroup>>>

export type LeaveGroupMutationError = ErrorType<ErrorResponse | void>
export type LeaveGroupMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  /** Ride URL slug */
  rideSlug: string
  /** Group ID (TSID) */
  groupId: string
}

/**
 * Leave a ride group
 * @summary Leave ride group
 */
export const useLeaveGroup = <TError = ErrorType<ErrorResponse | void>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof leaveGroup>>,
      TError,
      LeaveGroupMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof leaveGroup>>,
  TError,
  LeaveGroupMutationVariables,
  TContext
> => {
  return useMutation(getLeaveGroupMutationOptions(options), queryClient)
}
/**
 * Ticks or unticks the named people and answers the whole list read again; whoever is no longer registered in the group is ignored. Same rights and window as the read. Since 23.6.0
 * @summary Tick who is there
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 * @param groupId Group ID (TSID)
 */
export const markRollCall = (
  teamSlug: string,
  rideSlug: string,
  groupId: string,
  rollCallRequest: BodyType<RollCallRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RollCallDto>(
    {
      url: `/api/teams/${teamSlug}/rides/${rideSlug}/groups/${groupId}/roll-call`,
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      data: rollCallRequest,
      signal,
    },
    options
  )
}

export const getMarkRollCallMutationKey = () => ['markRollCall'] as const

export const getMarkRollCallMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof markRollCall>>,
    TError,
    MarkRollCallMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof markRollCall>>,
  TError,
  MarkRollCallMutationVariables,
  TContext
> => {
  const mutationKey = getMarkRollCallMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof markRollCall>>,
    MarkRollCallMutationVariables
  > = (props) => {
    const { teamSlug, rideSlug, groupId, data } = props ?? {}

    return markRollCall(teamSlug, rideSlug, groupId, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type MarkRollCallMutationResult = NonNullable<Awaited<ReturnType<typeof markRollCall>>>
export type MarkRollCallMutationBody = BodyType<RollCallRequest>
export type MarkRollCallMutationError = ErrorType<ErrorResponse>
export type MarkRollCallMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  /** Ride URL slug */
  rideSlug: string
  /** Group ID (TSID) */
  groupId: string
  data: BodyType<RollCallRequest>
}

/**
 * Ticks or unticks the named people and answers the whole list read again; whoever is no longer registered in the group is ignored. Same rights and window as the read. Since 23.6.0
 * @summary Tick who is there
 */
export const useMarkRollCall = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof markRollCall>>,
      TError,
      MarkRollCallMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof markRollCall>>,
  TError,
  MarkRollCallMutationVariables,
  TContext
> => {
  return useMutation(getMarkRollCallMutationOptions(options), queryClient)
}
/**
 * Everyone registered in the group, ticked or not. Organizers, platform administrators, or the group's capitaine while a member of the team; never open to an application or a device. Open from 3 hours before the group's start to 30 days after it. Since 23.6.0
 * @summary Read a group's roll call
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 * @param groupId Group ID (TSID)
 */
export const getRollCall = (
  teamSlug: string,
  rideSlug: string,
  groupId: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RollCallDto>(
    {
      url: `/api/teams/${teamSlug}/rides/${rideSlug}/groups/${groupId}/roll-call`,
      method: 'GET',
      signal,
    },
    options
  )
}

export const getGetRollCallQueryKey = (teamSlug: string, rideSlug: string, groupId: string) => {
  const queryKey = [`/api/teams/${teamSlug}/rides/${rideSlug}/groups/${groupId}/roll-call`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof getRollCall>>,
    ErrorType<ErrorResponse>
  >
}

export const getGetRollCallQueryOptions = <
  TData = Awaited<ReturnType<typeof getRollCall>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  groupId: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRollCall>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getGetRollCallQueryKey(teamSlug, rideSlug, groupId)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof getRollCall>>> = ({ signal }) =>
    getRollCall(teamSlug, rideSlug, groupId, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled:
      teamSlug !== null &&
      teamSlug !== undefined &&
      rideSlug !== null &&
      rideSlug !== undefined &&
      groupId !== null &&
      groupId !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof getRollCall>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRollCall>>, TError>
  }
}

export type GetRollCallQueryResult = NonNullable<Awaited<ReturnType<typeof getRollCall>>>
export type GetRollCallQueryError = ErrorType<ErrorResponse>

/**
 * Everyone registered in the group, ticked or not. Organizers, platform administrators, or the group's capitaine while a member of the team; never open to an application or a device. Open from 3 hours before the group's start to 30 days after it. Since 23.6.0
 * @summary Read a group's roll call
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 * @param groupId Group ID (TSID)
 */
export function useGetRollCall<
  TData = Awaited<ReturnType<typeof getRollCall>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  groupId: string,
  options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRollCall>>, TError, TData>> &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRollCall>>,
          TError,
          Awaited<ReturnType<typeof getRollCall>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRollCall>>, TError>
}
/**
 * Everyone registered in the group, ticked or not. Organizers, platform administrators, or the group's capitaine while a member of the team; never open to an application or a device. Open from 3 hours before the group's start to 30 days after it. Since 23.6.0
 * @summary Read a group's roll call
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 * @param groupId Group ID (TSID)
 */
export function useGetRollCall<
  TData = Awaited<ReturnType<typeof getRollCall>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  groupId: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRollCall>>, TError, TData>> &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRollCall>>,
          TError,
          Awaited<ReturnType<typeof getRollCall>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRollCall>>, TError>
}
/**
 * Everyone registered in the group, ticked or not. Organizers, platform administrators, or the group's capitaine while a member of the team; never open to an application or a device. Open from 3 hours before the group's start to 30 days after it. Since 23.6.0
 * @summary Read a group's roll call
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 * @param groupId Group ID (TSID)
 */
export function useGetRollCall<
  TData = Awaited<ReturnType<typeof getRollCall>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  groupId: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRollCall>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRollCall>>, TError>
}
/**
 * Everyone registered in the group, ticked or not. Organizers, platform administrators, or the group's capitaine while a member of the team; never open to an application or a device. Open from 3 hours before the group's start to 30 days after it. Since 23.6.0
 * @summary Read a group's roll call
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 * @param groupId Group ID (TSID)
 */
export function useGetRollCall<
  TData = Awaited<ReturnType<typeof getRollCall>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  groupId: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRollCall>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRollCall>>, TError>
} {
  const queryOptions = getGetRollCallQueryOptions(teamSlug, rideSlug, groupId, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRollCall>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * Everyone registered in the group, ticked or not. Organizers, platform administrators, or the group's capitaine while a member of the team; never open to an application or a device. Open from 3 hours before the group's start to 30 days after it. Since 23.6.0
 * @summary Read a group's roll call
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 * @param groupId Group ID (TSID)
 */
export const prefetchGetRollCallQuery = async <
  TData = Awaited<ReturnType<typeof getRollCall>>,
  TError = ErrorType<ErrorResponse>,
>(
  queryClient: QueryClient,
  teamSlug: string,
  rideSlug: string,
  groupId: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRollCall>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getGetRollCallQueryOptions(teamSlug, rideSlug, groupId, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * Writes the whole after-ride text of one group, once it has left; both fields empty removes it. Organizers, or the group's capitaine while a member of the team.
 * @summary Tell how a group's ride went
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 * @param groupId Group ID (TSID)
 */
export const saveRideStory = (
  teamSlug: string,
  rideSlug: string,
  groupId: string,
  rideStoryRequest: BodyType<RideStoryRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RideGroupStoryDto>(
    {
      url: `/api/teams/${teamSlug}/rides/${rideSlug}/groups/${groupId}/story`,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      data: rideStoryRequest,
      signal,
    },
    options
  )
}

export const getSaveRideStoryMutationKey = () => ['saveRideStory'] as const

export const getSaveRideStoryMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof saveRideStory>>,
    TError,
    SaveRideStoryMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof saveRideStory>>,
  TError,
  SaveRideStoryMutationVariables,
  TContext
> => {
  const mutationKey = getSaveRideStoryMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof saveRideStory>>,
    SaveRideStoryMutationVariables
  > = (props) => {
    const { teamSlug, rideSlug, groupId, data } = props ?? {}

    return saveRideStory(teamSlug, rideSlug, groupId, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type SaveRideStoryMutationResult = NonNullable<Awaited<ReturnType<typeof saveRideStory>>>
export type SaveRideStoryMutationBody = BodyType<RideStoryRequest>
export type SaveRideStoryMutationError = ErrorType<ErrorResponse>
export type SaveRideStoryMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  /** Ride URL slug */
  rideSlug: string
  /** Group ID (TSID) */
  groupId: string
  data: BodyType<RideStoryRequest>
}

/**
 * Writes the whole after-ride text of one group, once it has left; both fields empty removes it. Organizers, or the group's capitaine while a member of the team.
 * @summary Tell how a group's ride went
 */
export const useSaveRideStory = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof saveRideStory>>,
      TError,
      SaveRideStoryMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof saveRideStory>>,
  TError,
  SaveRideStoryMutationVariables,
  TContext
> => {
  return useMutation(getSaveRideStoryMutationOptions(options), queryClient)
}
/**
 * Moves the caller from their group of the ride to this one, in one transaction: on any refusal the registration stays where it was. The same checks as join for the group joined (full, already left, ride cancelled or not readable). Switching to the group already joined changes nothing (200). The organisers are told of the new group as of a join.
 * @summary Switch ride group
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 * @param groupId Group to move to (TSID)
 */
export const switchGroup = (
  teamSlug: string,
  rideSlug: string,
  groupId: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RideParticipationDto>(
    {
      url: `/api/teams/${teamSlug}/rides/${rideSlug}/groups/${groupId}/switch`,
      method: 'POST',
      signal,
    },
    options
  )
}

export const getSwitchGroupMutationKey = () => ['switchGroup'] as const

export const getSwitchGroupMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof switchGroup>>,
    TError,
    SwitchGroupMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof switchGroup>>,
  TError,
  SwitchGroupMutationVariables,
  TContext
> => {
  const mutationKey = getSwitchGroupMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof switchGroup>>,
    SwitchGroupMutationVariables
  > = (props) => {
    const { teamSlug, rideSlug, groupId } = props ?? {}

    return switchGroup(teamSlug, rideSlug, groupId, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type SwitchGroupMutationResult = NonNullable<Awaited<ReturnType<typeof switchGroup>>>

export type SwitchGroupMutationError = ErrorType<ErrorResponse>
export type SwitchGroupMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  /** Ride URL slug */
  rideSlug: string
  /** Group to move to (TSID) */
  groupId: string
}

/**
 * Moves the caller from their group of the ride to this one, in one transaction: on any refusal the registration stays where it was. The same checks as join for the group joined (full, already left, ride cancelled or not readable). Switching to the group already joined changes nothing (200). The organisers are told of the new group as of a join.
 * @summary Switch ride group
 */
export const useSwitchGroup = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof switchGroup>>,
      TError,
      SwitchGroupMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof switchGroup>>,
  TError,
  SwitchGroupMutationVariables,
  TContext
> => {
  return useMutation(getSwitchGroupMutationOptions(options), queryClient)
}
/**
 * One VEVENT for the ride, to add it on its own to a calendar. Readable by whoever may read the ride; no calendar token. It starts when the caller's group leaves when they are registered, at the ride's start otherwise; LOCATION is the start place's name, when the ride has one.
 * @summary Download ride as a calendar file
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const downloadRideIcs = (
  teamSlug: string,
  rideSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<string>(
    { url: `/api/teams/${teamSlug}/rides/${rideSlug}/ics`, method: 'GET', signal },
    options
  )
}

export const getDownloadRideIcsQueryKey = (teamSlug: string, rideSlug: string) => {
  const queryKey = [`/api/teams/${teamSlug}/rides/${rideSlug}/ics`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof downloadRideIcs>>,
    ErrorType<ErrorResponse>
  >
}

export const getDownloadRideIcsQueryOptions = <
  TData = Awaited<ReturnType<typeof downloadRideIcs>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof downloadRideIcs>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getDownloadRideIcsQueryKey(teamSlug, rideSlug)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof downloadRideIcs>>> = ({ signal }) =>
    downloadRideIcs(teamSlug, rideSlug, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled:
      teamSlug !== null && teamSlug !== undefined && rideSlug !== null && rideSlug !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof downloadRideIcs>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof downloadRideIcs>>, TError>
  }
}

export type DownloadRideIcsQueryResult = NonNullable<Awaited<ReturnType<typeof downloadRideIcs>>>
export type DownloadRideIcsQueryError = ErrorType<ErrorResponse>

/**
 * One VEVENT for the ride, to add it on its own to a calendar. Readable by whoever may read the ride; no calendar token. It starts when the caller's group leaves when they are registered, at the ride's start otherwise; LOCATION is the start place's name, when the ride has one.
 * @summary Download ride as a calendar file
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useDownloadRideIcs<
  TData = Awaited<ReturnType<typeof downloadRideIcs>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof downloadRideIcs>>, TError, TData>> &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof downloadRideIcs>>,
          TError,
          Awaited<ReturnType<typeof downloadRideIcs>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof downloadRideIcs>>, TError>
}
/**
 * One VEVENT for the ride, to add it on its own to a calendar. Readable by whoever may read the ride; no calendar token. It starts when the caller's group leaves when they are registered, at the ride's start otherwise; LOCATION is the start place's name, when the ride has one.
 * @summary Download ride as a calendar file
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useDownloadRideIcs<
  TData = Awaited<ReturnType<typeof downloadRideIcs>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof downloadRideIcs>>, TError, TData>> &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof downloadRideIcs>>,
          TError,
          Awaited<ReturnType<typeof downloadRideIcs>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof downloadRideIcs>>, TError>
}
/**
 * One VEVENT for the ride, to add it on its own to a calendar. Readable by whoever may read the ride; no calendar token. It starts when the caller's group leaves when they are registered, at the ride's start otherwise; LOCATION is the start place's name, when the ride has one.
 * @summary Download ride as a calendar file
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useDownloadRideIcs<
  TData = Awaited<ReturnType<typeof downloadRideIcs>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof downloadRideIcs>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof downloadRideIcs>>, TError>
}
/**
 * One VEVENT for the ride, to add it on its own to a calendar. Readable by whoever may read the ride; no calendar token. It starts when the caller's group leaves when they are registered, at the ride's start otherwise; LOCATION is the start place's name, when the ride has one.
 * @summary Download ride as a calendar file
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useDownloadRideIcs<
  TData = Awaited<ReturnType<typeof downloadRideIcs>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof downloadRideIcs>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof downloadRideIcs>>, TError>
} {
  const queryOptions = getDownloadRideIcsQueryOptions(teamSlug, rideSlug, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof downloadRideIcs>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * One VEVENT for the ride, to add it on its own to a calendar. Readable by whoever may read the ride; no calendar token. It starts when the caller's group leaves when they are registered, at the ride's start otherwise; LOCATION is the start place's name, when the ride has one.
 * @summary Download ride as a calendar file
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const prefetchDownloadRideIcsQuery = async <
  TData = Awaited<ReturnType<typeof downloadRideIcs>>,
  TError = ErrorType<ErrorResponse>,
>(
  queryClient: QueryClient,
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof downloadRideIcs>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getDownloadRideIcsQueryOptions(teamSlug, rideSlug, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * Send a short plain-text message to the people registered to a published ride, all of them or one group, among the groups that have not left. Each receives it in their notifications (a RIDE_UPDATED whose changes are MESSAGE) and, unless turned off, as a push notification; never by e-mail. The sender does not receive it. It cannot be edited or withdrawn. Limited per ride and per person over 24 hours. Requires the right to edit the ride.
 * @summary Message the people registered
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const sendRideMessage = (
  teamSlug: string,
  rideSlug: string,
  rideMessageRequest: BodyType<RideMessageRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RideMessageAnswer>(
    {
      url: `/api/teams/${teamSlug}/rides/${rideSlug}/messages`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: rideMessageRequest,
      signal,
    },
    options
  )
}

export const getSendRideMessageMutationKey = () => ['sendRideMessage'] as const

export const getSendRideMessageMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof sendRideMessage>>,
    TError,
    SendRideMessageMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof sendRideMessage>>,
  TError,
  SendRideMessageMutationVariables,
  TContext
> => {
  const mutationKey = getSendRideMessageMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof sendRideMessage>>,
    SendRideMessageMutationVariables
  > = (props) => {
    const { teamSlug, rideSlug, data } = props ?? {}

    return sendRideMessage(teamSlug, rideSlug, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type SendRideMessageMutationResult = NonNullable<Awaited<ReturnType<typeof sendRideMessage>>>
export type SendRideMessageMutationBody = BodyType<RideMessageRequest>
export type SendRideMessageMutationError = ErrorType<ErrorResponse>
export type SendRideMessageMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  /** Ride URL slug */
  rideSlug: string
  data: BodyType<RideMessageRequest>
}

/**
 * Send a short plain-text message to the people registered to a published ride, all of them or one group, among the groups that have not left. Each receives it in their notifications (a RIDE_UPDATED whose changes are MESSAGE) and, unless turned off, as a push notification; never by e-mail. The sender does not receive it. It cannot be edited or withdrawn. Limited per ride and per person over 24 hours. Requires the right to edit the ride.
 * @summary Message the people registered
 */
export const useSendRideMessage = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof sendRideMessage>>,
      TError,
      SendRideMessageMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof sendRideMessage>>,
  TError,
  SendRideMessageMutationVariables,
  TContext
> => {
  return useMutation(getSendRideMessageMutationOptions(options), queryClient)
}
/**
 * One page of the people registered to the ride, or to one of its groups, earliest registrations first, searchable by display name. The ride detail only embeds the first few; this is the whole list, with its total. Members of the team only (and platform administrators): member names are never sent to anyone else.
 * @summary List ride participants
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const getRideParticipants = (
  teamSlug: string,
  rideSlug: string,
  params?: GetRideParticipantsParams,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<ParticipantListResponse>(
    { url: `/api/teams/${teamSlug}/rides/${rideSlug}/participants`, method: 'GET', params, signal },
    options
  )
}

export const getGetRideParticipantsQueryKey = (
  teamSlug: string,
  rideSlug: string,
  params?: GetRideParticipantsParams
) => {
  const queryKey = [
    `/api/teams/${teamSlug}/rides/${rideSlug}/participants`,
    ...(params ? [params] : []),
  ] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof getRideParticipants>>,
    ErrorType<ErrorResponse>
  >
}

export const getGetRideParticipantsQueryOptions = <
  TData = Awaited<ReturnType<typeof getRideParticipants>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  params?: GetRideParticipantsParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRideParticipants>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey =
    queryOptions?.queryKey ?? getGetRideParticipantsQueryKey(teamSlug, rideSlug, params)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof getRideParticipants>>> = ({ signal }) =>
    getRideParticipants(teamSlug, rideSlug, params, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled:
      teamSlug !== null && teamSlug !== undefined && rideSlug !== null && rideSlug !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof getRideParticipants>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideParticipants>>, TError>
  }
}

export type GetRideParticipantsQueryResult = NonNullable<
  Awaited<ReturnType<typeof getRideParticipants>>
>
export type GetRideParticipantsQueryError = ErrorType<ErrorResponse>

/**
 * One page of the people registered to the ride, or to one of its groups, earliest registrations first, searchable by display name. The ride detail only embeds the first few; this is the whole list, with its total. Members of the team only (and platform administrators): member names are never sent to anyone else.
 * @summary List ride participants
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideParticipants<
  TData = Awaited<ReturnType<typeof getRideParticipants>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  params: undefined | GetRideParticipantsParams,
  options: {
    query: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRideParticipants>>, TError, TData>
    > &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRideParticipants>>,
          TError,
          Awaited<ReturnType<typeof getRideParticipants>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideParticipants>>, TError>
}
/**
 * One page of the people registered to the ride, or to one of its groups, earliest registrations first, searchable by display name. The ride detail only embeds the first few; this is the whole list, with its total. Members of the team only (and platform administrators): member names are never sent to anyone else.
 * @summary List ride participants
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideParticipants<
  TData = Awaited<ReturnType<typeof getRideParticipants>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  params?: GetRideParticipantsParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRideParticipants>>, TError, TData>
    > &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRideParticipants>>,
          TError,
          Awaited<ReturnType<typeof getRideParticipants>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideParticipants>>, TError>
}
/**
 * One page of the people registered to the ride, or to one of its groups, earliest registrations first, searchable by display name. The ride detail only embeds the first few; this is the whole list, with its total. Members of the team only (and platform administrators): member names are never sent to anyone else.
 * @summary List ride participants
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideParticipants<
  TData = Awaited<ReturnType<typeof getRideParticipants>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  params?: GetRideParticipantsParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRideParticipants>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideParticipants>>, TError>
}
/**
 * One page of the people registered to the ride, or to one of its groups, earliest registrations first, searchable by display name. The ride detail only embeds the first few; this is the whole list, with its total. Members of the team only (and platform administrators): member names are never sent to anyone else.
 * @summary List ride participants
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideParticipants<
  TData = Awaited<ReturnType<typeof getRideParticipants>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  params?: GetRideParticipantsParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRideParticipants>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideParticipants>>, TError>
} {
  const queryOptions = getGetRideParticipantsQueryOptions(teamSlug, rideSlug, params, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideParticipants>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * One page of the people registered to the ride, or to one of its groups, earliest registrations first, searchable by display name. The ride detail only embeds the first few; this is the whole list, with its total. Members of the team only (and platform administrators): member names are never sent to anyone else.
 * @summary List ride participants
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const prefetchGetRideParticipantsQuery = async <
  TData = Awaited<ReturnType<typeof getRideParticipants>>,
  TError = ErrorType<ErrorResponse>,
>(
  queryClient: QueryClient,
  teamSlug: string,
  rideSlug: string,
  params?: GetRideParticipantsParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRideParticipants>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getGetRideParticipantsQueryOptions(teamSlug, rideSlug, params, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * Erase a soft-deleted ride and everything that hangs off it (groups, participations, comments, files). Same rights as restoring it. Irreversible. The plain delete stays a soft delete.
 * @summary Permanently delete ride
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const purgeRide = (
  teamSlug: string,
  rideSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<void>(
    { url: `/api/teams/${teamSlug}/rides/${rideSlug}/permanent`, method: 'DELETE', signal },
    options
  )
}

export const getPurgeRideMutationKey = () => ['purgeRide'] as const

export const getPurgeRideMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof purgeRide>>,
    TError,
    PurgeRideMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof purgeRide>>,
  TError,
  PurgeRideMutationVariables,
  TContext
> => {
  const mutationKey = getPurgeRideMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof purgeRide>>,
    PurgeRideMutationVariables
  > = (props) => {
    const { teamSlug, rideSlug } = props ?? {}

    return purgeRide(teamSlug, rideSlug, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type PurgeRideMutationResult = NonNullable<Awaited<ReturnType<typeof purgeRide>>>

export type PurgeRideMutationError = ErrorType<ErrorResponse>
export type PurgeRideMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  /** Ride URL slug */
  rideSlug: string
}

/**
 * Erase a soft-deleted ride and everything that hangs off it (groups, participations, comments, files). Same rights as restoring it. Irreversible. The plain delete stays a soft delete.
 * @summary Permanently delete ride
 */
export const usePurgeRide = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof purgeRide>>,
      TError,
      PurgeRideMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof purgeRide>>,
  TError,
  PurgeRideMutationVariables,
  TContext
> => {
  return useMutation(getPurgeRideMutationOptions(options), queryClient)
}
/**
 * Change ride URL slug. Requires organizer permissions.
 * @summary Change ride slug
 * @param teamSlug Team URL slug
 * @param rideSlug Current ride URL slug
 */
export const changeRideSlug = (
  teamSlug: string,
  rideSlug: string,
  slugChangeRequest: BodyType<SlugChangeRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RideDto>(
    {
      url: `/api/teams/${teamSlug}/rides/${rideSlug}/slug`,
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      data: slugChangeRequest,
      signal,
    },
    options
  )
}

export const getChangeRideSlugMutationKey = () => ['changeRideSlug'] as const

export const getChangeRideSlugMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof changeRideSlug>>,
    TError,
    ChangeRideSlugMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof changeRideSlug>>,
  TError,
  ChangeRideSlugMutationVariables,
  TContext
> => {
  const mutationKey = getChangeRideSlugMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof changeRideSlug>>,
    ChangeRideSlugMutationVariables
  > = (props) => {
    const { teamSlug, rideSlug, data } = props ?? {}

    return changeRideSlug(teamSlug, rideSlug, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type ChangeRideSlugMutationResult = NonNullable<Awaited<ReturnType<typeof changeRideSlug>>>
export type ChangeRideSlugMutationBody = BodyType<SlugChangeRequest>
export type ChangeRideSlugMutationError = ErrorType<ErrorResponse>
export type ChangeRideSlugMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  /** Current ride URL slug */
  rideSlug: string
  data: BodyType<SlugChangeRequest>
}

/**
 * Change ride URL slug. Requires organizer permissions.
 * @summary Change ride slug
 */
export const useChangeRideSlug = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof changeRideSlug>>,
      TError,
      ChangeRideSlugMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof changeRideSlug>>,
  TError,
  ChangeRideSlugMutationVariables,
  TContext
> => {
  return useMutation(getChangeRideSlugMutationOptions(options), queryClient)
}
/**
 * Change the ride's status and nothing else — what a list row can do without the full ride. Same side effects as a status change through the update. Requires organizer permissions.
 * @summary Change ride status
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const changeRideStatus = (
  teamSlug: string,
  rideSlug: string,
  statusChangeRequest: BodyType<StatusChangeRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RideDto>(
    {
      url: `/api/teams/${teamSlug}/rides/${rideSlug}/status`,
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      data: statusChangeRequest,
      signal,
    },
    options
  )
}

export const getChangeRideStatusMutationKey = () => ['changeRideStatus'] as const

export const getChangeRideStatusMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof changeRideStatus>>,
    TError,
    ChangeRideStatusMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof changeRideStatus>>,
  TError,
  ChangeRideStatusMutationVariables,
  TContext
> => {
  const mutationKey = getChangeRideStatusMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof changeRideStatus>>,
    ChangeRideStatusMutationVariables
  > = (props) => {
    const { teamSlug, rideSlug, data } = props ?? {}

    return changeRideStatus(teamSlug, rideSlug, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type ChangeRideStatusMutationResult = NonNullable<
  Awaited<ReturnType<typeof changeRideStatus>>
>
export type ChangeRideStatusMutationBody = BodyType<StatusChangeRequest>
export type ChangeRideStatusMutationError = ErrorType<ErrorResponse>
export type ChangeRideStatusMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  /** Ride URL slug */
  rideSlug: string
  data: BodyType<StatusChangeRequest>
}

/**
 * Change the ride's status and nothing else — what a list row can do without the full ride. Same side effects as a status change through the update. Requires organizer permissions.
 * @summary Change ride status
 */
export const useChangeRideStatus = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof changeRideStatus>>,
      TError,
      ChangeRideStatusMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof changeRideStatus>>,
  TError,
  ChangeRideStatusMutationVariables,
  TContext
> => {
  return useMutation(getChangeRideStatusMutationOptions(options), queryClient)
}
/**
 * Who came and how it went, per group that has left. Team members and platform administrators only; never open to an application or a device.
 * @summary What was written after a ride
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const getRideStories = (
  teamSlug: string,
  rideSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RideStoriesResponse>(
    { url: `/api/teams/${teamSlug}/rides/${rideSlug}/stories`, method: 'GET', signal },
    options
  )
}

export const getGetRideStoriesQueryKey = (teamSlug: string, rideSlug: string) => {
  const queryKey = [`/api/teams/${teamSlug}/rides/${rideSlug}/stories`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof getRideStories>>,
    ErrorType<ErrorResponse>
  >
}

export const getGetRideStoriesQueryOptions = <
  TData = Awaited<ReturnType<typeof getRideStories>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRideStories>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getGetRideStoriesQueryKey(teamSlug, rideSlug)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof getRideStories>>> = ({ signal }) =>
    getRideStories(teamSlug, rideSlug, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled:
      teamSlug !== null && teamSlug !== undefined && rideSlug !== null && rideSlug !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof getRideStories>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideStories>>, TError>
  }
}

export type GetRideStoriesQueryResult = NonNullable<Awaited<ReturnType<typeof getRideStories>>>
export type GetRideStoriesQueryError = ErrorType<ErrorResponse>

/**
 * Who came and how it went, per group that has left. Team members and platform administrators only; never open to an application or a device.
 * @summary What was written after a ride
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideStories<
  TData = Awaited<ReturnType<typeof getRideStories>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRideStories>>, TError, TData>> &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRideStories>>,
          TError,
          Awaited<ReturnType<typeof getRideStories>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideStories>>, TError>
}
/**
 * Who came and how it went, per group that has left. Team members and platform administrators only; never open to an application or a device.
 * @summary What was written after a ride
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideStories<
  TData = Awaited<ReturnType<typeof getRideStories>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRideStories>>, TError, TData>> &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRideStories>>,
          TError,
          Awaited<ReturnType<typeof getRideStories>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideStories>>, TError>
}
/**
 * Who came and how it went, per group that has left. Team members and platform administrators only; never open to an application or a device.
 * @summary What was written after a ride
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideStories<
  TData = Awaited<ReturnType<typeof getRideStories>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRideStories>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideStories>>, TError>
}
/**
 * Who came and how it went, per group that has left. Team members and platform administrators only; never open to an application or a device.
 * @summary What was written after a ride
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideStories<
  TData = Awaited<ReturnType<typeof getRideStories>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRideStories>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideStories>>, TError>
} {
  const queryOptions = getGetRideStoriesQueryOptions(teamSlug, rideSlug, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideStories>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * Who came and how it went, per group that has left. Team members and platform administrators only; never open to an application or a device.
 * @summary What was written after a ride
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const prefetchGetRideStoriesQuery = async <
  TData = Awaited<ReturnType<typeof getRideStories>>,
  TError = ErrorType<ErrorResponse>,
>(
  queryClient: QueryClient,
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRideStories>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getGetRideStoriesQueryOptions(teamSlug, rideSlug, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * Restore a soft-deleted ride. Requires organizer permissions.
 * @summary Restore ride
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const undeleteRide = (
  teamSlug: string,
  rideSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RideDto>(
    { url: `/api/teams/${teamSlug}/rides/${rideSlug}/undelete`, method: 'POST', signal },
    options
  )
}

export const getUndeleteRideMutationKey = () => ['undeleteRide'] as const

export const getUndeleteRideMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof undeleteRide>>,
    TError,
    UndeleteRideMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof undeleteRide>>,
  TError,
  UndeleteRideMutationVariables,
  TContext
> => {
  const mutationKey = getUndeleteRideMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof undeleteRide>>,
    UndeleteRideMutationVariables
  > = (props) => {
    const { teamSlug, rideSlug } = props ?? {}

    return undeleteRide(teamSlug, rideSlug, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type UndeleteRideMutationResult = NonNullable<Awaited<ReturnType<typeof undeleteRide>>>

export type UndeleteRideMutationError = ErrorType<ErrorResponse>
export type UndeleteRideMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  /** Ride URL slug */
  rideSlug: string
}

/**
 * Restore a soft-deleted ride. Requires organizer permissions.
 * @summary Restore ride
 */
export const useUndeleteRide = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof undeleteRide>>,
      TError,
      UndeleteRideMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof undeleteRide>>,
  TError,
  UndeleteRideMutationVariables,
  TContext
> => {
  return useMutation(getUndeleteRideMutationOptions(options), queryClient)
}
/**
 * The forecast for the ride: at the meeting point when it leaves, then along each group's route at its estimated passages (group speed, else 25 km/h). Read from the server's cache only — the forecast is refreshed in the background, never on request. Readable by whoever may read the ride, and then always 200: the state is in status. Cache-Control: private, no-cache with an ETag (revalidate with If-None-Match, 304 when unchanged); no-store when status is UNAVAILABLE.
 * @summary Get ride weather
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const getRideWeather = (
  teamSlug: string,
  rideSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RideWeatherDto>(
    { url: `/api/teams/${teamSlug}/rides/${rideSlug}/weather`, method: 'GET', signal },
    options
  )
}

export const getGetRideWeatherQueryKey = (teamSlug: string, rideSlug: string) => {
  const queryKey = [`/api/teams/${teamSlug}/rides/${rideSlug}/weather`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof getRideWeather>>,
    ErrorType<void | ErrorResponse>
  >
}

export const getGetRideWeatherQueryOptions = <
  TData = Awaited<ReturnType<typeof getRideWeather>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRideWeather>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getGetRideWeatherQueryKey(teamSlug, rideSlug)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof getRideWeather>>> = ({ signal }) =>
    getRideWeather(teamSlug, rideSlug, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled:
      teamSlug !== null && teamSlug !== undefined && rideSlug !== null && rideSlug !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof getRideWeather>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideWeather>>, TError>
  }
}

export type GetRideWeatherQueryResult = NonNullable<Awaited<ReturnType<typeof getRideWeather>>>
export type GetRideWeatherQueryError = ErrorType<void | ErrorResponse>

/**
 * The forecast for the ride: at the meeting point when it leaves, then along each group's route at its estimated passages (group speed, else 25 km/h). Read from the server's cache only — the forecast is refreshed in the background, never on request. Readable by whoever may read the ride, and then always 200: the state is in status. Cache-Control: private, no-cache with an ETag (revalidate with If-None-Match, 304 when unchanged); no-store when status is UNAVAILABLE.
 * @summary Get ride weather
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideWeather<
  TData = Awaited<ReturnType<typeof getRideWeather>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRideWeather>>, TError, TData>> &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRideWeather>>,
          TError,
          Awaited<ReturnType<typeof getRideWeather>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideWeather>>, TError>
}
/**
 * The forecast for the ride: at the meeting point when it leaves, then along each group's route at its estimated passages (group speed, else 25 km/h). Read from the server's cache only — the forecast is refreshed in the background, never on request. Readable by whoever may read the ride, and then always 200: the state is in status. Cache-Control: private, no-cache with an ETag (revalidate with If-None-Match, 304 when unchanged); no-store when status is UNAVAILABLE.
 * @summary Get ride weather
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideWeather<
  TData = Awaited<ReturnType<typeof getRideWeather>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRideWeather>>, TError, TData>> &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRideWeather>>,
          TError,
          Awaited<ReturnType<typeof getRideWeather>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideWeather>>, TError>
}
/**
 * The forecast for the ride: at the meeting point when it leaves, then along each group's route at its estimated passages (group speed, else 25 km/h). Read from the server's cache only — the forecast is refreshed in the background, never on request. Readable by whoever may read the ride, and then always 200: the state is in status. Cache-Control: private, no-cache with an ETag (revalidate with If-None-Match, 304 when unchanged); no-store when status is UNAVAILABLE.
 * @summary Get ride weather
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideWeather<
  TData = Awaited<ReturnType<typeof getRideWeather>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRideWeather>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideWeather>>, TError>
}
/**
 * The forecast for the ride: at the meeting point when it leaves, then along each group's route at its estimated passages (group speed, else 25 km/h). Read from the server's cache only — the forecast is refreshed in the background, never on request. Readable by whoever may read the ride, and then always 200: the state is in status. Cache-Control: private, no-cache with an ETag (revalidate with If-None-Match, 304 when unchanged); no-store when status is UNAVAILABLE.
 * @summary Get ride weather
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideWeather<
  TData = Awaited<ReturnType<typeof getRideWeather>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRideWeather>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideWeather>>, TError>
} {
  const queryOptions = getGetRideWeatherQueryOptions(teamSlug, rideSlug, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideWeather>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * The forecast for the ride: at the meeting point when it leaves, then along each group's route at its estimated passages (group speed, else 25 km/h). Read from the server's cache only — the forecast is refreshed in the background, never on request. Readable by whoever may read the ride, and then always 200: the state is in status. Cache-Control: private, no-cache with an ETag (revalidate with If-None-Match, 304 when unchanged); no-store when status is UNAVAILABLE.
 * @summary Get ride weather
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const prefetchGetRideWeatherQuery = async <
  TData = Awaited<ReturnType<typeof getRideWeather>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  queryClient: QueryClient,
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRideWeather>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getGetRideWeatherQueryOptions(teamSlug, rideSlug, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}
