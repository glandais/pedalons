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

import type { ErrorResponse, GetDepartureWeatherParams, PointWeatherDto } from '../../dto'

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
 * The forecast at a point at an instant within the next seven days, for the ride form. Read from the server's cache only: a missing or stale forecast is asked for and the answer is UNAVAILABLE or STALE — read again a few seconds later. 200 in every state (OUT_OF_RANGE for a past instant, NOT_YET_AVAILABLE beyond seven days). Cache-Control: private, no-cache with an ETag (304 when unchanged); no-store when UNAVAILABLE. Organisers and above; 60 reads per 15 minutes per account.
 * @summary Get the weather at a point and time
 * @param teamSlug Team URL slug
 */
export const getDepartureWeather = (
  teamSlug: string,
  params: GetDepartureWeatherParams,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<PointWeatherDto>(
    { url: `/api/teams/${teamSlug}/weather/departure`, method: 'GET', params, signal },
    options
  )
}

export const getGetDepartureWeatherQueryKey = (
  teamSlug: string,
  params?: GetDepartureWeatherParams
) => {
  const queryKey = [
    `/api/teams/${teamSlug}/weather/departure`,
    ...(params ? [params] : []),
  ] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof getDepartureWeather>>,
    ErrorType<void | ErrorResponse>
  >
}

export const getGetDepartureWeatherQueryOptions = <
  TData = Awaited<ReturnType<typeof getDepartureWeather>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  params: GetDepartureWeatherParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getDepartureWeather>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getGetDepartureWeatherQueryKey(teamSlug, params)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof getDepartureWeather>>> = ({ signal }) =>
    getDepartureWeather(teamSlug, params, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled: teamSlug !== null && teamSlug !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof getDepartureWeather>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getDepartureWeather>>, TError>
  }
}

export type GetDepartureWeatherQueryResult = NonNullable<
  Awaited<ReturnType<typeof getDepartureWeather>>
>
export type GetDepartureWeatherQueryError = ErrorType<void | ErrorResponse>

/**
 * The forecast at a point at an instant within the next seven days, for the ride form. Read from the server's cache only: a missing or stale forecast is asked for and the answer is UNAVAILABLE or STALE — read again a few seconds later. 200 in every state (OUT_OF_RANGE for a past instant, NOT_YET_AVAILABLE beyond seven days). Cache-Control: private, no-cache with an ETag (304 when unchanged); no-store when UNAVAILABLE. Organisers and above; 60 reads per 15 minutes per account.
 * @summary Get the weather at a point and time
 * @param teamSlug Team URL slug
 */
export function useGetDepartureWeather<
  TData = Awaited<ReturnType<typeof getDepartureWeather>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  params: GetDepartureWeatherParams,
  options: {
    query: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getDepartureWeather>>, TError, TData>
    > &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof getDepartureWeather>>,
          TError,
          Awaited<ReturnType<typeof getDepartureWeather>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getDepartureWeather>>, TError>
}
/**
 * The forecast at a point at an instant within the next seven days, for the ride form. Read from the server's cache only: a missing or stale forecast is asked for and the answer is UNAVAILABLE or STALE — read again a few seconds later. 200 in every state (OUT_OF_RANGE for a past instant, NOT_YET_AVAILABLE beyond seven days). Cache-Control: private, no-cache with an ETag (304 when unchanged); no-store when UNAVAILABLE. Organisers and above; 60 reads per 15 minutes per account.
 * @summary Get the weather at a point and time
 * @param teamSlug Team URL slug
 */
export function useGetDepartureWeather<
  TData = Awaited<ReturnType<typeof getDepartureWeather>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  params: GetDepartureWeatherParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getDepartureWeather>>, TError, TData>
    > &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof getDepartureWeather>>,
          TError,
          Awaited<ReturnType<typeof getDepartureWeather>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getDepartureWeather>>, TError>
}
/**
 * The forecast at a point at an instant within the next seven days, for the ride form. Read from the server's cache only: a missing or stale forecast is asked for and the answer is UNAVAILABLE or STALE — read again a few seconds later. 200 in every state (OUT_OF_RANGE for a past instant, NOT_YET_AVAILABLE beyond seven days). Cache-Control: private, no-cache with an ETag (304 when unchanged); no-store when UNAVAILABLE. Organisers and above; 60 reads per 15 minutes per account.
 * @summary Get the weather at a point and time
 * @param teamSlug Team URL slug
 */
export function useGetDepartureWeather<
  TData = Awaited<ReturnType<typeof getDepartureWeather>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  params: GetDepartureWeatherParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getDepartureWeather>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getDepartureWeather>>, TError>
}
/**
 * The forecast at a point at an instant within the next seven days, for the ride form. Read from the server's cache only: a missing or stale forecast is asked for and the answer is UNAVAILABLE or STALE — read again a few seconds later. 200 in every state (OUT_OF_RANGE for a past instant, NOT_YET_AVAILABLE beyond seven days). Cache-Control: private, no-cache with an ETag (304 when unchanged); no-store when UNAVAILABLE. Organisers and above; 60 reads per 15 minutes per account.
 * @summary Get the weather at a point and time
 * @param teamSlug Team URL slug
 */
export function useGetDepartureWeather<
  TData = Awaited<ReturnType<typeof getDepartureWeather>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  params: GetDepartureWeatherParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getDepartureWeather>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getDepartureWeather>>, TError>
} {
  const queryOptions = getGetDepartureWeatherQueryOptions(teamSlug, params, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getDepartureWeather>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * The forecast at a point at an instant within the next seven days, for the ride form. Read from the server's cache only: a missing or stale forecast is asked for and the answer is UNAVAILABLE or STALE — read again a few seconds later. 200 in every state (OUT_OF_RANGE for a past instant, NOT_YET_AVAILABLE beyond seven days). Cache-Control: private, no-cache with an ETag (304 when unchanged); no-store when UNAVAILABLE. Organisers and above; 60 reads per 15 minutes per account.
 * @summary Get the weather at a point and time
 * @param teamSlug Team URL slug
 */
export const prefetchGetDepartureWeatherQuery = async <
  TData = Awaited<ReturnType<typeof getDepartureWeather>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  queryClient: QueryClient,
  teamSlug: string,
  params: GetDepartureWeatherParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getDepartureWeather>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getGetDepartureWeatherQueryOptions(teamSlug, params, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}
