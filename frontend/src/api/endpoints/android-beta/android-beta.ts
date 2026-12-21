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

import type { AndroidBetaDto, ErrorResponse } from '../../dto'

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
 * The Pédalons team adds the account's address to the testers' Google group by hand; the Play Store link follows by e-mail. Asking again has no effect.
 * @summary Ask to join the Android app's closed test
 */
export const joinAndroidBeta = (
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<AndroidBetaDto>(
    { url: `/api/users/me/android-beta`, method: 'POST', signal },
    options
  )
}

export const getJoinAndroidBetaMutationKey = () => ['joinAndroidBeta'] as const

export const getJoinAndroidBetaMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<Awaited<ReturnType<typeof joinAndroidBeta>>, TError, void, TContext>
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<Awaited<ReturnType<typeof joinAndroidBeta>>, TError, void, TContext> => {
  const mutationKey = getJoinAndroidBetaMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<Awaited<ReturnType<typeof joinAndroidBeta>>, void> = () => {
    return joinAndroidBeta(requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type JoinAndroidBetaMutationResult = NonNullable<Awaited<ReturnType<typeof joinAndroidBeta>>>

export type JoinAndroidBetaMutationError = ErrorType<ErrorResponse>

/**
 * The Pédalons team adds the account's address to the testers' Google group by hand; the Play Store link follows by e-mail. Asking again has no effect.
 * @summary Ask to join the Android app's closed test
 */
export const useJoinAndroidBeta = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof joinAndroidBeta>>,
      TError,
      void,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<Awaited<ReturnType<typeof joinAndroidBeta>>, TError, void, TContext> => {
  return useMutation(getJoinAndroidBetaMutationOptions(options), queryClient)
}
/**
 * @summary Whether I asked to join the Android app's closed test
 */
export const getMyAndroidBeta = (
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<AndroidBetaDto>(
    { url: `/api/users/me/android-beta`, method: 'GET', signal },
    options
  )
}

export const getGetMyAndroidBetaQueryKey = () => {
  const queryKey = [`/api/users/me/android-beta`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof getMyAndroidBeta>>,
    ErrorType<ErrorResponse>
  >
}

export const getGetMyAndroidBetaQueryOptions = <
  TData = Awaited<ReturnType<typeof getMyAndroidBeta>>,
  TError = ErrorType<ErrorResponse>,
>(options?: {
  query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getMyAndroidBeta>>, TError, TData>>
  request?: SecondParameter<typeof axiosMutator>
}) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getGetMyAndroidBetaQueryKey()

  const queryFn: QueryFunction<Awaited<ReturnType<typeof getMyAndroidBeta>>> = ({ signal }) =>
    getMyAndroidBeta(requestOptions, signal)

  return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
    Awaited<ReturnType<typeof getMyAndroidBeta>>,
    TError,
    TData
  > & { queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getMyAndroidBeta>>, TError> }
}

export type GetMyAndroidBetaQueryResult = NonNullable<Awaited<ReturnType<typeof getMyAndroidBeta>>>
export type GetMyAndroidBetaQueryError = ErrorType<ErrorResponse>

/** @summary Whether I asked to join the Android app's closed test */
export function useGetMyAndroidBeta<
  TData = Awaited<ReturnType<typeof getMyAndroidBeta>>,
  TError = ErrorType<ErrorResponse>,
>(
  options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getMyAndroidBeta>>, TError, TData>> &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof getMyAndroidBeta>>,
          TError,
          Awaited<ReturnType<typeof getMyAndroidBeta>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getMyAndroidBeta>>, TError>
}
/** @summary Whether I asked to join the Android app's closed test */
export function useGetMyAndroidBeta<
  TData = Awaited<ReturnType<typeof getMyAndroidBeta>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getMyAndroidBeta>>, TError, TData>> &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof getMyAndroidBeta>>,
          TError,
          Awaited<ReturnType<typeof getMyAndroidBeta>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getMyAndroidBeta>>, TError>
}
/** @summary Whether I asked to join the Android app's closed test */
export function useGetMyAndroidBeta<
  TData = Awaited<ReturnType<typeof getMyAndroidBeta>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getMyAndroidBeta>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getMyAndroidBeta>>, TError>
}
/** @summary Whether I asked to join the Android app's closed test */
export function useGetMyAndroidBeta<
  TData = Awaited<ReturnType<typeof getMyAndroidBeta>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getMyAndroidBeta>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getMyAndroidBeta>>, TError>
} {
  const queryOptions = getGetMyAndroidBetaQueryOptions(options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getMyAndroidBeta>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/** @summary Whether I asked to join the Android app's closed test */
export const prefetchGetMyAndroidBetaQuery = async <
  TData = Awaited<ReturnType<typeof getMyAndroidBeta>>,
  TError = ErrorType<ErrorResponse>,
>(
  queryClient: QueryClient,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getMyAndroidBeta>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getGetMyAndroidBetaQueryOptions(options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}
