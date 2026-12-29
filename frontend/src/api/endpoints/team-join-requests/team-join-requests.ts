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
  CreateJoinRequestRequest,
  ErrorResponse,
  JoinRequestDto,
  JoinRequestListResponse,
  ListJoinRequestsParams,
  MemberDto,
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
 * For a visible team that is not open to free joining. The team's administrators are notified. Asking again while a request is pending returns it. A private team answers a non-member as an unknown one. Since 23.4.0.
 * @summary Ask to join a team
 * @param teamSlug Team URL slug
 */
export const requestToJoin = (
  teamSlug: string,
  createJoinRequestRequest: BodyType<CreateJoinRequestRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<JoinRequestDto>(
    {
      url: `/api/teams/${teamSlug}/join-requests`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: createJoinRequestRequest,
      signal,
    },
    options
  )
}

export const getRequestToJoinMutationKey = () => ['requestToJoin'] as const

export const getRequestToJoinMutationOptions = <
  TError = ErrorType<ErrorResponse | void>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof requestToJoin>>,
    TError,
    RequestToJoinMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof requestToJoin>>,
  TError,
  RequestToJoinMutationVariables,
  TContext
> => {
  const mutationKey = getRequestToJoinMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof requestToJoin>>,
    RequestToJoinMutationVariables
  > = (props) => {
    const { teamSlug, data } = props ?? {}

    return requestToJoin(teamSlug, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type RequestToJoinMutationResult = NonNullable<Awaited<ReturnType<typeof requestToJoin>>>
export type RequestToJoinMutationBody = BodyType<CreateJoinRequestRequest>
export type RequestToJoinMutationError = ErrorType<ErrorResponse | void>
export type RequestToJoinMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  data: BodyType<CreateJoinRequestRequest>
}

/**
 * For a visible team that is not open to free joining. The team's administrators are notified. Asking again while a request is pending returns it. A private team answers a non-member as an unknown one. Since 23.4.0.
 * @summary Ask to join a team
 */
export const useRequestToJoin = <TError = ErrorType<ErrorResponse | void>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof requestToJoin>>,
      TError,
      RequestToJoinMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof requestToJoin>>,
  TError,
  RequestToJoinMutationVariables,
  TContext
> => {
  return useMutation(getRequestToJoinMutationOptions(options), queryClient)
}
/**
 * Administrators only, oldest first. Since 23.4.0.
 * @summary List the pending requests to join
 * @param teamSlug Team URL slug
 */
export const listJoinRequests = (
  teamSlug: string,
  params?: ListJoinRequestsParams,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<JoinRequestListResponse>(
    { url: `/api/teams/${teamSlug}/join-requests`, method: 'GET', params, signal },
    options
  )
}

export const getListJoinRequestsQueryKey = (teamSlug: string, params?: ListJoinRequestsParams) => {
  const queryKey = [`/api/teams/${teamSlug}/join-requests`, ...(params ? [params] : [])] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof listJoinRequests>>,
    ErrorType<ErrorResponse>
  >
}

export const getListJoinRequestsQueryOptions = <
  TData = Awaited<ReturnType<typeof listJoinRequests>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  params?: ListJoinRequestsParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listJoinRequests>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getListJoinRequestsQueryKey(teamSlug, params)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof listJoinRequests>>> = ({ signal }) =>
    listJoinRequests(teamSlug, params, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled: teamSlug !== null && teamSlug !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof listJoinRequests>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listJoinRequests>>, TError>
  }
}

export type ListJoinRequestsQueryResult = NonNullable<Awaited<ReturnType<typeof listJoinRequests>>>
export type ListJoinRequestsQueryError = ErrorType<ErrorResponse>

/**
 * Administrators only, oldest first. Since 23.4.0.
 * @summary List the pending requests to join
 * @param teamSlug Team URL slug
 */
export function useListJoinRequests<
  TData = Awaited<ReturnType<typeof listJoinRequests>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  params: undefined | ListJoinRequestsParams,
  options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof listJoinRequests>>, TError, TData>> &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof listJoinRequests>>,
          TError,
          Awaited<ReturnType<typeof listJoinRequests>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listJoinRequests>>, TError>
}
/**
 * Administrators only, oldest first. Since 23.4.0.
 * @summary List the pending requests to join
 * @param teamSlug Team URL slug
 */
export function useListJoinRequests<
  TData = Awaited<ReturnType<typeof listJoinRequests>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  params?: ListJoinRequestsParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listJoinRequests>>, TError, TData>> &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof listJoinRequests>>,
          TError,
          Awaited<ReturnType<typeof listJoinRequests>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listJoinRequests>>, TError>
}
/**
 * Administrators only, oldest first. Since 23.4.0.
 * @summary List the pending requests to join
 * @param teamSlug Team URL slug
 */
export function useListJoinRequests<
  TData = Awaited<ReturnType<typeof listJoinRequests>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  params?: ListJoinRequestsParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listJoinRequests>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listJoinRequests>>, TError>
}
/**
 * Administrators only, oldest first. Since 23.4.0.
 * @summary List the pending requests to join
 * @param teamSlug Team URL slug
 */
export function useListJoinRequests<
  TData = Awaited<ReturnType<typeof listJoinRequests>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  params?: ListJoinRequestsParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listJoinRequests>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listJoinRequests>>, TError>
} {
  const queryOptions = getListJoinRequestsQueryOptions(teamSlug, params, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listJoinRequests>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * Administrators only, oldest first. Since 23.4.0.
 * @summary List the pending requests to join
 * @param teamSlug Team URL slug
 */
export const prefetchListJoinRequestsQuery = async <
  TData = Awaited<ReturnType<typeof listJoinRequests>>,
  TError = ErrorType<ErrorResponse>,
>(
  queryClient: QueryClient,
  teamSlug: string,
  params?: ListJoinRequestsParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listJoinRequests>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getListJoinRequestsQueryOptions(teamSlug, params, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * Nothing pending is fine. Since 23.4.0.
 * @summary Withdraw my request to join
 * @param teamSlug Team URL slug
 */
export const withdrawJoinRequest = (
  teamSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<void>(
    { url: `/api/teams/${teamSlug}/join-requests/mine`, method: 'DELETE', signal },
    options
  )
}

export const getWithdrawJoinRequestMutationKey = () => ['withdrawJoinRequest'] as const

export const getWithdrawJoinRequestMutationOptions = <
  TError = ErrorType<ErrorResponse | void>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof withdrawJoinRequest>>,
    TError,
    WithdrawJoinRequestMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof withdrawJoinRequest>>,
  TError,
  WithdrawJoinRequestMutationVariables,
  TContext
> => {
  const mutationKey = getWithdrawJoinRequestMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof withdrawJoinRequest>>,
    WithdrawJoinRequestMutationVariables
  > = (props) => {
    const { teamSlug } = props ?? {}

    return withdrawJoinRequest(teamSlug, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type WithdrawJoinRequestMutationResult = NonNullable<
  Awaited<ReturnType<typeof withdrawJoinRequest>>
>

export type WithdrawJoinRequestMutationError = ErrorType<ErrorResponse | void>
export type WithdrawJoinRequestMutationVariables = {
  /** Team URL slug */
  teamSlug: string
}

/**
 * Nothing pending is fine. Since 23.4.0.
 * @summary Withdraw my request to join
 */
export const useWithdrawJoinRequest = <
  TError = ErrorType<ErrorResponse | void>,
  TContext = unknown,
>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof withdrawJoinRequest>>,
      TError,
      WithdrawJoinRequestMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof withdrawJoinRequest>>,
  TError,
  WithdrawJoinRequestMutationVariables,
  TContext
> => {
  return useMutation(getWithdrawJoinRequestMutationOptions(options), queryClient)
}
/**
 * Administrators only. The person becomes a member and is notified. A full team leaves the request pending. Since 23.4.0.
 * @summary Accept a request to join
 * @param teamSlug Team URL slug
 * @param requestId Request ID
 */
export const acceptJoinRequest = (
  teamSlug: string,
  requestId: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<MemberDto>(
    { url: `/api/teams/${teamSlug}/join-requests/${requestId}/accept`, method: 'POST', signal },
    options
  )
}

export const getAcceptJoinRequestMutationKey = () => ['acceptJoinRequest'] as const

export const getAcceptJoinRequestMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof acceptJoinRequest>>,
    TError,
    AcceptJoinRequestMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof acceptJoinRequest>>,
  TError,
  AcceptJoinRequestMutationVariables,
  TContext
> => {
  const mutationKey = getAcceptJoinRequestMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof acceptJoinRequest>>,
    AcceptJoinRequestMutationVariables
  > = (props) => {
    const { teamSlug, requestId } = props ?? {}

    return acceptJoinRequest(teamSlug, requestId, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type AcceptJoinRequestMutationResult = NonNullable<
  Awaited<ReturnType<typeof acceptJoinRequest>>
>

export type AcceptJoinRequestMutationError = ErrorType<ErrorResponse>
export type AcceptJoinRequestMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  /** Request ID */
  requestId: string
}

/**
 * Administrators only. The person becomes a member and is notified. A full team leaves the request pending. Since 23.4.0.
 * @summary Accept a request to join
 */
export const useAcceptJoinRequest = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof acceptJoinRequest>>,
      TError,
      AcceptJoinRequestMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof acceptJoinRequest>>,
  TError,
  AcceptJoinRequestMutationVariables,
  TContext
> => {
  return useMutation(getAcceptJoinRequestMutationOptions(options), queryClient)
}
/**
 * Administrators only. The person is told, without the name of who decided. Since 23.4.0.
 * @summary Decline a request to join
 * @param teamSlug Team URL slug
 * @param requestId Request ID
 */
export const declineJoinRequest = (
  teamSlug: string,
  requestId: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<void>(
    { url: `/api/teams/${teamSlug}/join-requests/${requestId}/decline`, method: 'POST', signal },
    options
  )
}

export const getDeclineJoinRequestMutationKey = () => ['declineJoinRequest'] as const

export const getDeclineJoinRequestMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof declineJoinRequest>>,
    TError,
    DeclineJoinRequestMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof declineJoinRequest>>,
  TError,
  DeclineJoinRequestMutationVariables,
  TContext
> => {
  const mutationKey = getDeclineJoinRequestMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof declineJoinRequest>>,
    DeclineJoinRequestMutationVariables
  > = (props) => {
    const { teamSlug, requestId } = props ?? {}

    return declineJoinRequest(teamSlug, requestId, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type DeclineJoinRequestMutationResult = NonNullable<
  Awaited<ReturnType<typeof declineJoinRequest>>
>

export type DeclineJoinRequestMutationError = ErrorType<ErrorResponse>
export type DeclineJoinRequestMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  /** Request ID */
  requestId: string
}

/**
 * Administrators only. The person is told, without the name of who decided. Since 23.4.0.
 * @summary Decline a request to join
 */
export const useDeclineJoinRequest = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof declineJoinRequest>>,
      TError,
      DeclineJoinRequestMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof declineJoinRequest>>,
  TError,
  DeclineJoinRequestMutationVariables,
  TContext
> => {
  return useMutation(getDeclineJoinRequestMutationOptions(options), queryClient)
}
