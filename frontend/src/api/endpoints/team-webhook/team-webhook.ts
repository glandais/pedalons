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
  TeamWebhookDto,
  TeamWebhookRequest,
  TeamWebhookTestDto,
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
 * The message format is read from the URL: Slack, Discord, or a structured JSON document for anything else. Only https URLs to public addresses are accepted. Omitting the URL keeps the current one.
 * @summary Create or change the team's webhook
 * @param teamSlug Team URL slug
 */
export const saveTeamWebhook = (
  teamSlug: string,
  teamWebhookRequest: BodyType<TeamWebhookRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<TeamWebhookDto>(
    {
      url: `/api/teams/${teamSlug}/webhook`,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      data: teamWebhookRequest,
      signal,
    },
    options
  )
}

export const getSaveTeamWebhookMutationKey = () => ['saveTeamWebhook'] as const

export const getSaveTeamWebhookMutationOptions = <
  TError = ErrorType<ErrorResponse | void>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof saveTeamWebhook>>,
    TError,
    SaveTeamWebhookMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof saveTeamWebhook>>,
  TError,
  SaveTeamWebhookMutationVariables,
  TContext
> => {
  const mutationKey = getSaveTeamWebhookMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof saveTeamWebhook>>,
    SaveTeamWebhookMutationVariables
  > = (props) => {
    const { teamSlug, data } = props ?? {}

    return saveTeamWebhook(teamSlug, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type SaveTeamWebhookMutationResult = NonNullable<Awaited<ReturnType<typeof saveTeamWebhook>>>
export type SaveTeamWebhookMutationBody = BodyType<TeamWebhookRequest>
export type SaveTeamWebhookMutationError = ErrorType<ErrorResponse | void>
export type SaveTeamWebhookMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  data: BodyType<TeamWebhookRequest>
}

/**
 * The message format is read from the URL: Slack, Discord, or a structured JSON document for anything else. Only https URLs to public addresses are accepted. Omitting the URL keeps the current one.
 * @summary Create or change the team's webhook
 */
export const useSaveTeamWebhook = <TError = ErrorType<ErrorResponse | void>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof saveTeamWebhook>>,
      TError,
      SaveTeamWebhookMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof saveTeamWebhook>>,
  TError,
  SaveTeamWebhookMutationVariables,
  TContext
> => {
  return useMutation(getSaveTeamWebhookMutationOptions(options), queryClient)
}
/**
 * The webhook with its URL masked — the URL is a secret. `configured` is false when the team has none.
 * @summary Get the team's webhook
 * @param teamSlug Team URL slug
 */
export const getTeamWebhook = (
  teamSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<TeamWebhookDto>(
    { url: `/api/teams/${teamSlug}/webhook`, method: 'GET', signal },
    options
  )
}

export const getGetTeamWebhookQueryKey = (teamSlug: string) => {
  const queryKey = [`/api/teams/${teamSlug}/webhook`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof getTeamWebhook>>,
    ErrorType<void | ErrorResponse>
  >
}

export const getGetTeamWebhookQueryOptions = <
  TData = Awaited<ReturnType<typeof getTeamWebhook>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getTeamWebhook>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getGetTeamWebhookQueryKey(teamSlug)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof getTeamWebhook>>> = ({ signal }) =>
    getTeamWebhook(teamSlug, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled: teamSlug !== null && teamSlug !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof getTeamWebhook>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getTeamWebhook>>, TError>
  }
}

export type GetTeamWebhookQueryResult = NonNullable<Awaited<ReturnType<typeof getTeamWebhook>>>
export type GetTeamWebhookQueryError = ErrorType<void | ErrorResponse>

/**
 * The webhook with its URL masked — the URL is a secret. `configured` is false when the team has none.
 * @summary Get the team's webhook
 * @param teamSlug Team URL slug
 */
export function useGetTeamWebhook<
  TData = Awaited<ReturnType<typeof getTeamWebhook>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getTeamWebhook>>, TError, TData>> &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof getTeamWebhook>>,
          TError,
          Awaited<ReturnType<typeof getTeamWebhook>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getTeamWebhook>>, TError>
}
/**
 * The webhook with its URL masked — the URL is a secret. `configured` is false when the team has none.
 * @summary Get the team's webhook
 * @param teamSlug Team URL slug
 */
export function useGetTeamWebhook<
  TData = Awaited<ReturnType<typeof getTeamWebhook>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getTeamWebhook>>, TError, TData>> &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof getTeamWebhook>>,
          TError,
          Awaited<ReturnType<typeof getTeamWebhook>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getTeamWebhook>>, TError>
}
/**
 * The webhook with its URL masked — the URL is a secret. `configured` is false when the team has none.
 * @summary Get the team's webhook
 * @param teamSlug Team URL slug
 */
export function useGetTeamWebhook<
  TData = Awaited<ReturnType<typeof getTeamWebhook>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getTeamWebhook>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getTeamWebhook>>, TError>
}
/**
 * The webhook with its URL masked — the URL is a secret. `configured` is false when the team has none.
 * @summary Get the team's webhook
 * @param teamSlug Team URL slug
 */
export function useGetTeamWebhook<
  TData = Awaited<ReturnType<typeof getTeamWebhook>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getTeamWebhook>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getTeamWebhook>>, TError>
} {
  const queryOptions = getGetTeamWebhookQueryOptions(teamSlug, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getTeamWebhook>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * The webhook with its URL masked — the URL is a secret. `configured` is false when the team has none.
 * @summary Get the team's webhook
 * @param teamSlug Team URL slug
 */
export const prefetchGetTeamWebhookQuery = async <
  TData = Awaited<ReturnType<typeof getTeamWebhook>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  queryClient: QueryClient,
  teamSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getTeamWebhook>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getGetTeamWebhookQueryOptions(teamSlug, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * @summary Remove the team's webhook
 * @param teamSlug Team URL slug
 */
export const deleteTeamWebhook = (
  teamSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<void>(
    { url: `/api/teams/${teamSlug}/webhook`, method: 'DELETE', signal },
    options
  )
}

export const getDeleteTeamWebhookMutationKey = () => ['deleteTeamWebhook'] as const

export const getDeleteTeamWebhookMutationOptions = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof deleteTeamWebhook>>,
    TError,
    DeleteTeamWebhookMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof deleteTeamWebhook>>,
  TError,
  DeleteTeamWebhookMutationVariables,
  TContext
> => {
  const mutationKey = getDeleteTeamWebhookMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof deleteTeamWebhook>>,
    DeleteTeamWebhookMutationVariables
  > = (props) => {
    const { teamSlug } = props ?? {}

    return deleteTeamWebhook(teamSlug, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type DeleteTeamWebhookMutationResult = NonNullable<
  Awaited<ReturnType<typeof deleteTeamWebhook>>
>

export type DeleteTeamWebhookMutationError = ErrorType<void | ErrorResponse>
export type DeleteTeamWebhookMutationVariables = {
  /** Team URL slug */
  teamSlug: string
}

/** @summary Remove the team's webhook */
export const useDeleteTeamWebhook = <TError = ErrorType<void | ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof deleteTeamWebhook>>,
      TError,
      DeleteTeamWebhookMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof deleteTeamWebhook>>,
  TError,
  DeleteTeamWebhookMutationVariables,
  TContext
> => {
  return useMutation(getDeleteTeamWebhookMutationOptions(options), queryClient)
}
/**
 * Same rules as the announcements webhook: format read from the URL, https to a public address only, no URL keeps the current one. Posts the comments of the team's rides and trips (stages and replies included), never their author.
 * @summary Create or change the team's comments webhook
 * @param teamSlug Team URL slug
 */
export const saveTeamCommentWebhook = (
  teamSlug: string,
  teamWebhookRequest: BodyType<TeamWebhookRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<TeamWebhookDto>(
    {
      url: `/api/teams/${teamSlug}/webhook/comments`,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      data: teamWebhookRequest,
      signal,
    },
    options
  )
}

export const getSaveTeamCommentWebhookMutationKey = () => ['saveTeamCommentWebhook'] as const

export const getSaveTeamCommentWebhookMutationOptions = <
  TError = ErrorType<ErrorResponse | void>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof saveTeamCommentWebhook>>,
    TError,
    SaveTeamCommentWebhookMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof saveTeamCommentWebhook>>,
  TError,
  SaveTeamCommentWebhookMutationVariables,
  TContext
> => {
  const mutationKey = getSaveTeamCommentWebhookMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof saveTeamCommentWebhook>>,
    SaveTeamCommentWebhookMutationVariables
  > = (props) => {
    const { teamSlug, data } = props ?? {}

    return saveTeamCommentWebhook(teamSlug, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type SaveTeamCommentWebhookMutationResult = NonNullable<
  Awaited<ReturnType<typeof saveTeamCommentWebhook>>
>
export type SaveTeamCommentWebhookMutationBody = BodyType<TeamWebhookRequest>
export type SaveTeamCommentWebhookMutationError = ErrorType<ErrorResponse | void>
export type SaveTeamCommentWebhookMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  data: BodyType<TeamWebhookRequest>
}

/**
 * Same rules as the announcements webhook: format read from the URL, https to a public address only, no URL keeps the current one. Posts the comments of the team's rides and trips (stages and replies included), never their author.
 * @summary Create or change the team's comments webhook
 */
export const useSaveTeamCommentWebhook = <
  TError = ErrorType<ErrorResponse | void>,
  TContext = unknown,
>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof saveTeamCommentWebhook>>,
      TError,
      SaveTeamCommentWebhookMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof saveTeamCommentWebhook>>,
  TError,
  SaveTeamCommentWebhookMutationVariables,
  TContext
> => {
  return useMutation(getSaveTeamCommentWebhookMutationOptions(options), queryClient)
}
/**
 * The optional second webhook, for the comments of the team's rides and trips (stages and replies included), never their author. URL masked, as for the first one; `configured` is false when the team has none.
 * @summary Get the team's comments webhook
 * @param teamSlug Team URL slug
 */
export const getTeamCommentWebhook = (
  teamSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<TeamWebhookDto>(
    { url: `/api/teams/${teamSlug}/webhook/comments`, method: 'GET', signal },
    options
  )
}

export const getGetTeamCommentWebhookQueryKey = (teamSlug: string) => {
  const queryKey = [`/api/teams/${teamSlug}/webhook/comments`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof getTeamCommentWebhook>>,
    ErrorType<void | ErrorResponse>
  >
}

export const getGetTeamCommentWebhookQueryOptions = <
  TData = Awaited<ReturnType<typeof getTeamCommentWebhook>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getTeamCommentWebhook>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getGetTeamCommentWebhookQueryKey(teamSlug)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof getTeamCommentWebhook>>> = ({ signal }) =>
    getTeamCommentWebhook(teamSlug, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled: teamSlug !== null && teamSlug !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof getTeamCommentWebhook>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getTeamCommentWebhook>>, TError>
  }
}

export type GetTeamCommentWebhookQueryResult = NonNullable<
  Awaited<ReturnType<typeof getTeamCommentWebhook>>
>
export type GetTeamCommentWebhookQueryError = ErrorType<void | ErrorResponse>

/**
 * The optional second webhook, for the comments of the team's rides and trips (stages and replies included), never their author. URL masked, as for the first one; `configured` is false when the team has none.
 * @summary Get the team's comments webhook
 * @param teamSlug Team URL slug
 */
export function useGetTeamCommentWebhook<
  TData = Awaited<ReturnType<typeof getTeamCommentWebhook>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  options: {
    query: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getTeamCommentWebhook>>, TError, TData>
    > &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof getTeamCommentWebhook>>,
          TError,
          Awaited<ReturnType<typeof getTeamCommentWebhook>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getTeamCommentWebhook>>, TError>
}
/**
 * The optional second webhook, for the comments of the team's rides and trips (stages and replies included), never their author. URL masked, as for the first one; `configured` is false when the team has none.
 * @summary Get the team's comments webhook
 * @param teamSlug Team URL slug
 */
export function useGetTeamCommentWebhook<
  TData = Awaited<ReturnType<typeof getTeamCommentWebhook>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getTeamCommentWebhook>>, TError, TData>
    > &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof getTeamCommentWebhook>>,
          TError,
          Awaited<ReturnType<typeof getTeamCommentWebhook>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getTeamCommentWebhook>>, TError>
}
/**
 * The optional second webhook, for the comments of the team's rides and trips (stages and replies included), never their author. URL masked, as for the first one; `configured` is false when the team has none.
 * @summary Get the team's comments webhook
 * @param teamSlug Team URL slug
 */
export function useGetTeamCommentWebhook<
  TData = Awaited<ReturnType<typeof getTeamCommentWebhook>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getTeamCommentWebhook>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getTeamCommentWebhook>>, TError>
}
/**
 * The optional second webhook, for the comments of the team's rides and trips (stages and replies included), never their author. URL masked, as for the first one; `configured` is false when the team has none.
 * @summary Get the team's comments webhook
 * @param teamSlug Team URL slug
 */
export function useGetTeamCommentWebhook<
  TData = Awaited<ReturnType<typeof getTeamCommentWebhook>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getTeamCommentWebhook>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getTeamCommentWebhook>>, TError>
} {
  const queryOptions = getGetTeamCommentWebhookQueryOptions(teamSlug, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getTeamCommentWebhook>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * The optional second webhook, for the comments of the team's rides and trips (stages and replies included), never their author. URL masked, as for the first one; `configured` is false when the team has none.
 * @summary Get the team's comments webhook
 * @param teamSlug Team URL slug
 */
export const prefetchGetTeamCommentWebhookQuery = async <
  TData = Awaited<ReturnType<typeof getTeamCommentWebhook>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  queryClient: QueryClient,
  teamSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getTeamCommentWebhook>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getGetTeamCommentWebhookQueryOptions(teamSlug, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * @summary Remove the team's comments webhook
 * @param teamSlug Team URL slug
 */
export const deleteTeamCommentWebhook = (
  teamSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<void>(
    { url: `/api/teams/${teamSlug}/webhook/comments`, method: 'DELETE', signal },
    options
  )
}

export const getDeleteTeamCommentWebhookMutationKey = () => ['deleteTeamCommentWebhook'] as const

export const getDeleteTeamCommentWebhookMutationOptions = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof deleteTeamCommentWebhook>>,
    TError,
    DeleteTeamCommentWebhookMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof deleteTeamCommentWebhook>>,
  TError,
  DeleteTeamCommentWebhookMutationVariables,
  TContext
> => {
  const mutationKey = getDeleteTeamCommentWebhookMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof deleteTeamCommentWebhook>>,
    DeleteTeamCommentWebhookMutationVariables
  > = (props) => {
    const { teamSlug } = props ?? {}

    return deleteTeamCommentWebhook(teamSlug, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type DeleteTeamCommentWebhookMutationResult = NonNullable<
  Awaited<ReturnType<typeof deleteTeamCommentWebhook>>
>

export type DeleteTeamCommentWebhookMutationError = ErrorType<void | ErrorResponse>
export type DeleteTeamCommentWebhookMutationVariables = {
  /** Team URL slug */
  teamSlug: string
}

/** @summary Remove the team's comments webhook */
export const useDeleteTeamCommentWebhook = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof deleteTeamCommentWebhook>>,
      TError,
      DeleteTeamCommentWebhookMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof deleteTeamCommentWebhook>>,
  TError,
  DeleteTeamCommentWebhookMutationVariables,
  TContext
> => {
  return useMutation(getDeleteTeamCommentWebhookMutationOptions(options), queryClient)
}
/**
 * Posts a test message now and reports how the endpoint answered.
 * @summary Send a test message to the team's comments webhook
 * @param teamSlug Team URL slug
 */
export const testTeamCommentWebhook = (
  teamSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<TeamWebhookTestDto>(
    { url: `/api/teams/${teamSlug}/webhook/comments/test`, method: 'POST', signal },
    options
  )
}

export const getTestTeamCommentWebhookMutationKey = () => ['testTeamCommentWebhook'] as const

export const getTestTeamCommentWebhookMutationOptions = <
  TError = ErrorType<ErrorResponse | void>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof testTeamCommentWebhook>>,
    TError,
    TestTeamCommentWebhookMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof testTeamCommentWebhook>>,
  TError,
  TestTeamCommentWebhookMutationVariables,
  TContext
> => {
  const mutationKey = getTestTeamCommentWebhookMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof testTeamCommentWebhook>>,
    TestTeamCommentWebhookMutationVariables
  > = (props) => {
    const { teamSlug } = props ?? {}

    return testTeamCommentWebhook(teamSlug, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type TestTeamCommentWebhookMutationResult = NonNullable<
  Awaited<ReturnType<typeof testTeamCommentWebhook>>
>

export type TestTeamCommentWebhookMutationError = ErrorType<ErrorResponse | void>
export type TestTeamCommentWebhookMutationVariables = {
  /** Team URL slug */
  teamSlug: string
}

/**
 * Posts a test message now and reports how the endpoint answered.
 * @summary Send a test message to the team's comments webhook
 */
export const useTestTeamCommentWebhook = <
  TError = ErrorType<ErrorResponse | void>,
  TContext = unknown,
>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof testTeamCommentWebhook>>,
      TError,
      TestTeamCommentWebhookMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof testTeamCommentWebhook>>,
  TError,
  TestTeamCommentWebhookMutationVariables,
  TContext
> => {
  return useMutation(getTestTeamCommentWebhookMutationOptions(options), queryClient)
}
/**
 * Posts a test message now and reports how the endpoint answered.
 * @summary Send a test message to the team's webhook
 * @param teamSlug Team URL slug
 */
export const testTeamWebhook = (
  teamSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<TeamWebhookTestDto>(
    { url: `/api/teams/${teamSlug}/webhook/test`, method: 'POST', signal },
    options
  )
}

export const getTestTeamWebhookMutationKey = () => ['testTeamWebhook'] as const

export const getTestTeamWebhookMutationOptions = <
  TError = ErrorType<ErrorResponse | void>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof testTeamWebhook>>,
    TError,
    TestTeamWebhookMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof testTeamWebhook>>,
  TError,
  TestTeamWebhookMutationVariables,
  TContext
> => {
  const mutationKey = getTestTeamWebhookMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof testTeamWebhook>>,
    TestTeamWebhookMutationVariables
  > = (props) => {
    const { teamSlug } = props ?? {}

    return testTeamWebhook(teamSlug, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type TestTeamWebhookMutationResult = NonNullable<Awaited<ReturnType<typeof testTeamWebhook>>>

export type TestTeamWebhookMutationError = ErrorType<ErrorResponse | void>
export type TestTeamWebhookMutationVariables = {
  /** Team URL slug */
  teamSlug: string
}

/**
 * Posts a test message now and reports how the endpoint answered.
 * @summary Send a test message to the team's webhook
 */
export const useTestTeamWebhook = <TError = ErrorType<ErrorResponse | void>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof testTeamWebhook>>,
      TError,
      TestTeamWebhookMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof testTeamWebhook>>,
  TError,
  TestTeamWebhookMutationVariables,
  TContext
> => {
  return useMutation(getTestTeamWebhookMutationOptions(options), queryClient)
}
