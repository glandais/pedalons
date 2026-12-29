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
  AdminAndroidBetaSignupDto,
  AdminAndroidBetaSignupListResponse,
  AndroidBetaGroupRequest,
  ErrorResponse,
  ListAndroidBetaSignupsParams,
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
 * Every domain, newest first, with their member.
 * @summary List the Android beta sign-ups
 */
export const listAndroidBetaSignups = (
  params?: ListAndroidBetaSignupsParams,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<AdminAndroidBetaSignupListResponse>(
    { url: `/api/admin/android-beta-signups`, method: 'GET', params, signal },
    options
  )
}

export const getListAndroidBetaSignupsQueryKey = (params?: ListAndroidBetaSignupsParams) => {
  const queryKey = [`/api/admin/android-beta-signups`, ...(params ? [params] : [])] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof listAndroidBetaSignups>>,
    ErrorType<void | ErrorResponse>
  >
}

export const getListAndroidBetaSignupsQueryOptions = <
  TData = Awaited<ReturnType<typeof listAndroidBetaSignups>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  params?: ListAndroidBetaSignupsParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAndroidBetaSignups>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getListAndroidBetaSignupsQueryKey(params)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof listAndroidBetaSignups>>> = ({ signal }) =>
    listAndroidBetaSignups(params, requestOptions, signal)

  return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
    Awaited<ReturnType<typeof listAndroidBetaSignups>>,
    TError,
    TData
  > & { queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAndroidBetaSignups>>, TError> }
}

export type ListAndroidBetaSignupsQueryResult = NonNullable<
  Awaited<ReturnType<typeof listAndroidBetaSignups>>
>
export type ListAndroidBetaSignupsQueryError = ErrorType<void | ErrorResponse>

/**
 * Every domain, newest first, with their member.
 * @summary List the Android beta sign-ups
 */
export function useListAndroidBetaSignups<
  TData = Awaited<ReturnType<typeof listAndroidBetaSignups>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  params: undefined | ListAndroidBetaSignupsParams,
  options: {
    query: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAndroidBetaSignups>>, TError, TData>
    > &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof listAndroidBetaSignups>>,
          TError,
          Awaited<ReturnType<typeof listAndroidBetaSignups>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAndroidBetaSignups>>, TError>
}
/**
 * Every domain, newest first, with their member.
 * @summary List the Android beta sign-ups
 */
export function useListAndroidBetaSignups<
  TData = Awaited<ReturnType<typeof listAndroidBetaSignups>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  params?: ListAndroidBetaSignupsParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAndroidBetaSignups>>, TError, TData>
    > &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof listAndroidBetaSignups>>,
          TError,
          Awaited<ReturnType<typeof listAndroidBetaSignups>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAndroidBetaSignups>>, TError>
}
/**
 * Every domain, newest first, with their member.
 * @summary List the Android beta sign-ups
 */
export function useListAndroidBetaSignups<
  TData = Awaited<ReturnType<typeof listAndroidBetaSignups>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  params?: ListAndroidBetaSignupsParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAndroidBetaSignups>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAndroidBetaSignups>>, TError>
}
/**
 * Every domain, newest first, with their member.
 * @summary List the Android beta sign-ups
 */
export function useListAndroidBetaSignups<
  TData = Awaited<ReturnType<typeof listAndroidBetaSignups>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  params?: ListAndroidBetaSignupsParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAndroidBetaSignups>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAndroidBetaSignups>>, TError>
} {
  const queryOptions = getListAndroidBetaSignupsQueryOptions(params, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAndroidBetaSignups>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * Every domain, newest first, with their member.
 * @summary List the Android beta sign-ups
 */
export const prefetchListAndroidBetaSignupsQuery = async <
  TData = Awaited<ReturnType<typeof listAndroidBetaSignups>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  queryClient: QueryClient,
  params?: ListAndroidBetaSignupsParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAndroidBetaSignups>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getListAndroidBetaSignupsQueryOptions(params, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * The group itself is managed by hand on Google Groups. Once ticked, the store link is mailed to the member an hour later, unless it already was; unticking cancels it.
 * @summary Tell whether a member was added to the testers' Google group
 * @param signupId Sign-up ID (TSID)
 */
export const setAndroidBetaGroup = (
  signupId: string,
  androidBetaGroupRequest: BodyType<AndroidBetaGroupRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<AdminAndroidBetaSignupDto>(
    {
      url: `/api/admin/android-beta-signups/${signupId}/group`,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      data: androidBetaGroupRequest,
      signal,
    },
    options
  )
}

export const getSetAndroidBetaGroupMutationKey = () => ['setAndroidBetaGroup'] as const

export const getSetAndroidBetaGroupMutationOptions = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof setAndroidBetaGroup>>,
    TError,
    SetAndroidBetaGroupMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof setAndroidBetaGroup>>,
  TError,
  SetAndroidBetaGroupMutationVariables,
  TContext
> => {
  const mutationKey = getSetAndroidBetaGroupMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof setAndroidBetaGroup>>,
    SetAndroidBetaGroupMutationVariables
  > = (props) => {
    const { signupId, data } = props ?? {}

    return setAndroidBetaGroup(signupId, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type SetAndroidBetaGroupMutationResult = NonNullable<
  Awaited<ReturnType<typeof setAndroidBetaGroup>>
>
export type SetAndroidBetaGroupMutationBody = BodyType<AndroidBetaGroupRequest>
export type SetAndroidBetaGroupMutationError = ErrorType<void | ErrorResponse>
export type SetAndroidBetaGroupMutationVariables = {
  /** Sign-up ID (TSID) */
  signupId: string
  data: BodyType<AndroidBetaGroupRequest>
}

/**
 * The group itself is managed by hand on Google Groups. Once ticked, the store link is mailed to the member an hour later, unless it already was; unticking cancels it.
 * @summary Tell whether a member was added to the testers' Google group
 */
export const useSetAndroidBetaGroup = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof setAndroidBetaGroup>>,
      TError,
      SetAndroidBetaGroupMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof setAndroidBetaGroup>>,
  TError,
  SetAndroidBetaGroupMutationVariables,
  TContext
> => {
  return useMutation(getSetAndroidBetaGroupMutationOptions(options), queryClient)
}
/**
 * For the first time or again. Cancels the automatic mail still owed, if any.
 * @summary Mail the store link to a member now
 * @param signupId Sign-up ID (TSID)
 */
export const sendAndroidBetaLink = (
  signupId: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<void>(
    { url: `/api/admin/android-beta-signups/${signupId}/link`, method: 'POST', signal },
    options
  )
}

export const getSendAndroidBetaLinkMutationKey = () => ['sendAndroidBetaLink'] as const

export const getSendAndroidBetaLinkMutationOptions = <
  TError = ErrorType<ErrorResponse | void>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof sendAndroidBetaLink>>,
    TError,
    SendAndroidBetaLinkMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof sendAndroidBetaLink>>,
  TError,
  SendAndroidBetaLinkMutationVariables,
  TContext
> => {
  const mutationKey = getSendAndroidBetaLinkMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof sendAndroidBetaLink>>,
    SendAndroidBetaLinkMutationVariables
  > = (props) => {
    const { signupId } = props ?? {}

    return sendAndroidBetaLink(signupId, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type SendAndroidBetaLinkMutationResult = NonNullable<
  Awaited<ReturnType<typeof sendAndroidBetaLink>>
>

export type SendAndroidBetaLinkMutationError = ErrorType<ErrorResponse | void>
export type SendAndroidBetaLinkMutationVariables = {
  /** Sign-up ID (TSID) */
  signupId: string
}

/**
 * For the first time or again. Cancels the automatic mail still owed, if any.
 * @summary Mail the store link to a member now
 */
export const useSendAndroidBetaLink = <
  TError = ErrorType<ErrorResponse | void>,
  TContext = unknown,
>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof sendAndroidBetaLink>>,
      TError,
      SendAndroidBetaLinkMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof sendAndroidBetaLink>>,
  TError,
  SendAndroidBetaLinkMutationVariables,
  TContext
> => {
  return useMutation(getSendAndroidBetaLinkMutationOptions(options), queryClient)
}
