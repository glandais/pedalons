import { useQuery } from '@tanstack/react-query'
import type {
  DataTag,
  DefinedInitialDataOptions,
  DefinedUseQueryResult,
  QueryClient,
  QueryFunction,
  QueryKey,
  UndefinedInitialDataOptions,
  UseQueryOptions,
  UseQueryResult,
} from '@tanstack/react-query'

import type { ChangeEventDto, ErrorResponse } from '../../dto'

import { axiosMutator } from '../../../lib/axiosInstance.ts'
import type { ErrorType } from '../../../lib/axiosInstance.ts'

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
 * Server-sent events. `event: change` carries a ChangeEventDto (a signal: read the object again, nothing else travels); `event: resync` (data `{}`) says signals may have been lost and everything computed must be read again. A `: ping` comment is sent every 25 s. Team signals go to the team's members and platform administrators, a GPX preview's to its owner. The stream ends when the access token expires: reconnect with a fresh one. Event ids grow per backend and are not resumable.
 * @summary Stream change signals
 */
export const stream = (options?: SecondParameter<typeof axiosMutator>, signal?: AbortSignal) => {
  return axiosMutator<ChangeEventDto>({ url: `/api/me/changes`, method: 'GET', signal }, options)
}

export const getStreamQueryKey = () => {
  return [`/api/me/changes`] as const
}

export const getStreamQueryOptions = <
  TData = Awaited<ReturnType<typeof stream>>,
  TError = ErrorType<ErrorResponse | void>,
>(options?: {
  query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof stream>>, TError, TData>>
  request?: SecondParameter<typeof axiosMutator>
}) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getStreamQueryKey()

  const queryFn: QueryFunction<Awaited<ReturnType<typeof stream>>> = ({ signal }) =>
    stream(requestOptions, signal)

  return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
    Awaited<ReturnType<typeof stream>>,
    TError,
    TData
  > & { queryKey: DataTag<QueryKey, TData, TError> }
}

export type StreamQueryResult = NonNullable<Awaited<ReturnType<typeof stream>>>
export type StreamQueryError = ErrorType<ErrorResponse | void>

/**
 * Server-sent events. `event: change` carries a ChangeEventDto (a signal: read the object again, nothing else travels); `event: resync` (data `{}`) says signals may have been lost and everything computed must be read again. A `: ping` comment is sent every 25 s. Team signals go to the team's members and platform administrators, a GPX preview's to its owner. The stream ends when the access token expires: reconnect with a fresh one. Event ids grow per backend and are not resumable.
 * @summary Stream change signals
 */
export function useStream<
  TData = Awaited<ReturnType<typeof stream>>,
  TError = ErrorType<ErrorResponse | void>,
>(
  options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof stream>>, TError, TData>> &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof stream>>,
          TError,
          Awaited<ReturnType<typeof stream>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & { queryKey: DataTag<QueryKey, TData, TError> }
/**
 * Server-sent events. `event: change` carries a ChangeEventDto (a signal: read the object again, nothing else travels); `event: resync` (data `{}`) says signals may have been lost and everything computed must be read again. A `: ping` comment is sent every 25 s. Team signals go to the team's members and platform administrators, a GPX preview's to its owner. The stream ends when the access token expires: reconnect with a fresh one. Event ids grow per backend and are not resumable.
 * @summary Stream change signals
 */
export function useStream<
  TData = Awaited<ReturnType<typeof stream>>,
  TError = ErrorType<ErrorResponse | void>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof stream>>, TError, TData>> &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof stream>>,
          TError,
          Awaited<ReturnType<typeof stream>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & { queryKey: DataTag<QueryKey, TData, TError> }
/**
 * Server-sent events. `event: change` carries a ChangeEventDto (a signal: read the object again, nothing else travels); `event: resync` (data `{}`) says signals may have been lost and everything computed must be read again. A `: ping` comment is sent every 25 s. Team signals go to the team's members and platform administrators, a GPX preview's to its owner. The stream ends when the access token expires: reconnect with a fresh one. Event ids grow per backend and are not resumable.
 * @summary Stream change signals
 */
export function useStream<
  TData = Awaited<ReturnType<typeof stream>>,
  TError = ErrorType<ErrorResponse | void>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof stream>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & { queryKey: DataTag<QueryKey, TData, TError> }
/**
 * Server-sent events. `event: change` carries a ChangeEventDto (a signal: read the object again, nothing else travels); `event: resync` (data `{}`) says signals may have been lost and everything computed must be read again. A `: ping` comment is sent every 25 s. Team signals go to the team's members and platform administrators, a GPX preview's to its owner. The stream ends when the access token expires: reconnect with a fresh one. Event ids grow per backend and are not resumable.
 * @summary Stream change signals
 */
export function useStream<
  TData = Awaited<ReturnType<typeof stream>>,
  TError = ErrorType<ErrorResponse | void>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof stream>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & { queryKey: DataTag<QueryKey, TData, TError> } {
  const queryOptions = getStreamQueryOptions(options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * Server-sent events. `event: change` carries a ChangeEventDto (a signal: read the object again, nothing else travels); `event: resync` (data `{}`) says signals may have been lost and everything computed must be read again. A `: ping` comment is sent every 25 s. Team signals go to the team's members and platform administrators, a GPX preview's to its owner. The stream ends when the access token expires: reconnect with a fresh one. Event ids grow per backend and are not resumable.
 * @summary Stream change signals
 */
export const prefetchStreamQuery = async <
  TData = Awaited<ReturnType<typeof stream>>,
  TError = ErrorType<ErrorResponse | void>,
>(
  queryClient: QueryClient,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof stream>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getStreamQueryOptions(options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}
