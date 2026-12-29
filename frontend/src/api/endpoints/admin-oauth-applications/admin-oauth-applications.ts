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
  AdminOAuthClientListResponse,
  AdminUnregisteredOAuthClientListResponse,
  AdminUnregisteredOAuthClientRevokeRequest,
  ErrorResponse,
  ListAdminOAuthClientsParams,
  ListAdminUnregisteredOAuthClientsParams,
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
 * Every domain or one, newest first, with their owner.
 * @summary List the declared OAuth applications
 */
export const listAdminOAuthClients = (
  params?: ListAdminOAuthClientsParams,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<AdminOAuthClientListResponse>(
    { url: `/api/admin/oauth-clients`, method: 'GET', params, signal },
    options
  )
}

export const getListAdminOAuthClientsQueryKey = (params?: ListAdminOAuthClientsParams) => {
  const queryKey = [`/api/admin/oauth-clients`, ...(params ? [params] : [])] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof listAdminOAuthClients>>,
    ErrorType<void | ErrorResponse>
  >
}

export const getListAdminOAuthClientsQueryOptions = <
  TData = Awaited<ReturnType<typeof listAdminOAuthClients>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  params?: ListAdminOAuthClientsParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAdminOAuthClients>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getListAdminOAuthClientsQueryKey(params)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof listAdminOAuthClients>>> = ({ signal }) =>
    listAdminOAuthClients(params, requestOptions, signal)

  return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
    Awaited<ReturnType<typeof listAdminOAuthClients>>,
    TError,
    TData
  > & { queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAdminOAuthClients>>, TError> }
}

export type ListAdminOAuthClientsQueryResult = NonNullable<
  Awaited<ReturnType<typeof listAdminOAuthClients>>
>
export type ListAdminOAuthClientsQueryError = ErrorType<void | ErrorResponse>

/**
 * Every domain or one, newest first, with their owner.
 * @summary List the declared OAuth applications
 */
export function useListAdminOAuthClients<
  TData = Awaited<ReturnType<typeof listAdminOAuthClients>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  params: undefined | ListAdminOAuthClientsParams,
  options: {
    query: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAdminOAuthClients>>, TError, TData>
    > &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof listAdminOAuthClients>>,
          TError,
          Awaited<ReturnType<typeof listAdminOAuthClients>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAdminOAuthClients>>, TError>
}
/**
 * Every domain or one, newest first, with their owner.
 * @summary List the declared OAuth applications
 */
export function useListAdminOAuthClients<
  TData = Awaited<ReturnType<typeof listAdminOAuthClients>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  params?: ListAdminOAuthClientsParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAdminOAuthClients>>, TError, TData>
    > &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof listAdminOAuthClients>>,
          TError,
          Awaited<ReturnType<typeof listAdminOAuthClients>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAdminOAuthClients>>, TError>
}
/**
 * Every domain or one, newest first, with their owner.
 * @summary List the declared OAuth applications
 */
export function useListAdminOAuthClients<
  TData = Awaited<ReturnType<typeof listAdminOAuthClients>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  params?: ListAdminOAuthClientsParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAdminOAuthClients>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAdminOAuthClients>>, TError>
}
/**
 * Every domain or one, newest first, with their owner.
 * @summary List the declared OAuth applications
 */
export function useListAdminOAuthClients<
  TData = Awaited<ReturnType<typeof listAdminOAuthClients>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  params?: ListAdminOAuthClientsParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAdminOAuthClients>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAdminOAuthClients>>, TError>
} {
  const queryOptions = getListAdminOAuthClientsQueryOptions(params, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAdminOAuthClients>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * Every domain or one, newest first, with their owner.
 * @summary List the declared OAuth applications
 */
export const prefetchListAdminOAuthClientsQuery = async <
  TData = Awaited<ReturnType<typeof listAdminOAuthClients>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  queryClient: QueryClient,
  params?: ListAdminOAuthClientsParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAdminOAuthClients>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getListAdminOAuthClientsQueryOptions(params, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * The platform's own clients and those described by a document, with a live access, per domain. They have no owner: their accesses can only be cut.
 * @summary List the OAuth applications in no table
 */
export const listAdminUnregisteredOAuthClients = (
  params?: ListAdminUnregisteredOAuthClientsParams,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<AdminUnregisteredOAuthClientListResponse>(
    { url: `/api/admin/oauth-clients/unregistered`, method: 'GET', params, signal },
    options
  )
}

export const getListAdminUnregisteredOAuthClientsQueryKey = (
  params?: ListAdminUnregisteredOAuthClientsParams
) => {
  const queryKey = [`/api/admin/oauth-clients/unregistered`, ...(params ? [params] : [])] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>,
    ErrorType<void | ErrorResponse>
  >
}

export const getListAdminUnregisteredOAuthClientsQueryOptions = <
  TData = Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  params?: ListAdminUnregisteredOAuthClientsParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getListAdminUnregisteredOAuthClientsQueryKey(params)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>> = ({
    signal,
  }) => listAdminUnregisteredOAuthClients(params, requestOptions, signal)

  return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
    Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>,
    TError,
    TData
  > & {
    queryKey: DataTag<
      QueryKey,
      Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>,
      TError
    >
  }
}

export type ListAdminUnregisteredOAuthClientsQueryResult = NonNullable<
  Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>
>
export type ListAdminUnregisteredOAuthClientsQueryError = ErrorType<void | ErrorResponse>

/**
 * The platform's own clients and those described by a document, with a live access, per domain. They have no owner: their accesses can only be cut.
 * @summary List the OAuth applications in no table
 */
export function useListAdminUnregisteredOAuthClients<
  TData = Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  params: undefined | ListAdminUnregisteredOAuthClientsParams,
  options: {
    query: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>, TError, TData>
    > &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>,
          TError,
          Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>, TError>
}
/**
 * The platform's own clients and those described by a document, with a live access, per domain. They have no owner: their accesses can only be cut.
 * @summary List the OAuth applications in no table
 */
export function useListAdminUnregisteredOAuthClients<
  TData = Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  params?: ListAdminUnregisteredOAuthClientsParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>, TError, TData>
    > &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>,
          TError,
          Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>, TError>
}
/**
 * The platform's own clients and those described by a document, with a live access, per domain. They have no owner: their accesses can only be cut.
 * @summary List the OAuth applications in no table
 */
export function useListAdminUnregisteredOAuthClients<
  TData = Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  params?: ListAdminUnregisteredOAuthClientsParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>, TError>
}
/**
 * The platform's own clients and those described by a document, with a live access, per domain. They have no owner: their accesses can only be cut.
 * @summary List the OAuth applications in no table
 */
export function useListAdminUnregisteredOAuthClients<
  TData = Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  params?: ListAdminUnregisteredOAuthClientsParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>, TError>
} {
  const queryOptions = getListAdminUnregisteredOAuthClientsQueryOptions(params, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<
      QueryKey,
      Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>,
      TError
    >
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * The platform's own clients and those described by a document, with a live access, per domain. They have no owner: their accesses can only be cut.
 * @summary List the OAuth applications in no table
 */
export const prefetchListAdminUnregisteredOAuthClientsQuery = async <
  TData = Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  queryClient: QueryClient,
  params?: ListAdminUnregisteredOAuthClientsParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listAdminUnregisteredOAuthClients>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getListAdminUnregisteredOAuthClientsQueryOptions(params, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * In one domain: ends every access it opened and deletes its pending codes, at once.
 * @summary Cut every access to an OAuth application in no table
 */
export const revokeAdminUnregisteredOAuthClient = (
  adminUnregisteredOAuthClientRevokeRequest: BodyType<AdminUnregisteredOAuthClientRevokeRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<void>(
    {
      url: `/api/admin/oauth-clients/unregistered/revoke`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: adminUnregisteredOAuthClientRevokeRequest,
      signal,
    },
    options
  )
}

export const getRevokeAdminUnregisteredOAuthClientMutationKey = () =>
  ['revokeAdminUnregisteredOAuthClient'] as const

export const getRevokeAdminUnregisteredOAuthClientMutationOptions = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof revokeAdminUnregisteredOAuthClient>>,
    TError,
    RevokeAdminUnregisteredOAuthClientMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof revokeAdminUnregisteredOAuthClient>>,
  TError,
  RevokeAdminUnregisteredOAuthClientMutationVariables,
  TContext
> => {
  const mutationKey = getRevokeAdminUnregisteredOAuthClientMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof revokeAdminUnregisteredOAuthClient>>,
    RevokeAdminUnregisteredOAuthClientMutationVariables
  > = (props) => {
    const { data } = props ?? {}

    return revokeAdminUnregisteredOAuthClient(data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type RevokeAdminUnregisteredOAuthClientMutationResult = NonNullable<
  Awaited<ReturnType<typeof revokeAdminUnregisteredOAuthClient>>
>
export type RevokeAdminUnregisteredOAuthClientMutationBody =
  BodyType<AdminUnregisteredOAuthClientRevokeRequest>
export type RevokeAdminUnregisteredOAuthClientMutationError = ErrorType<void | ErrorResponse>
export type RevokeAdminUnregisteredOAuthClientMutationVariables = {
  data: BodyType<AdminUnregisteredOAuthClientRevokeRequest>
}

/**
 * In one domain: ends every access it opened and deletes its pending codes, at once.
 * @summary Cut every access to an OAuth application in no table
 */
export const useRevokeAdminUnregisteredOAuthClient = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof revokeAdminUnregisteredOAuthClient>>,
      TError,
      RevokeAdminUnregisteredOAuthClientMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof revokeAdminUnregisteredOAuthClient>>,
  TError,
  RevokeAdminUnregisteredOAuthClientMutationVariables,
  TContext
> => {
  return useMutation(getRevokeAdminUnregisteredOAuthClientMutationOptions(options), queryClient)
}
/**
 * Ends every access it opened and deletes its codes, at once. The owner is not told.
 * @summary Delete a declared OAuth application
 * @param oauthClientId Application ID (TSID), not its client_id
 */
export const deleteAdminOAuthClient = (
  oauthClientId: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<void>(
    { url: `/api/admin/oauth-clients/${oauthClientId}`, method: 'DELETE', signal },
    options
  )
}

export const getDeleteAdminOAuthClientMutationKey = () => ['deleteAdminOAuthClient'] as const

export const getDeleteAdminOAuthClientMutationOptions = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof deleteAdminOAuthClient>>,
    TError,
    DeleteAdminOAuthClientMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof deleteAdminOAuthClient>>,
  TError,
  DeleteAdminOAuthClientMutationVariables,
  TContext
> => {
  const mutationKey = getDeleteAdminOAuthClientMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof deleteAdminOAuthClient>>,
    DeleteAdminOAuthClientMutationVariables
  > = (props) => {
    const { oauthClientId } = props ?? {}

    return deleteAdminOAuthClient(oauthClientId, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type DeleteAdminOAuthClientMutationResult = NonNullable<
  Awaited<ReturnType<typeof deleteAdminOAuthClient>>
>

export type DeleteAdminOAuthClientMutationError = ErrorType<void | ErrorResponse>
export type DeleteAdminOAuthClientMutationVariables = {
  /** Application ID (TSID), not its client_id */
  oauthClientId: string
}

/**
 * Ends every access it opened and deletes its codes, at once. The owner is not told.
 * @summary Delete a declared OAuth application
 */
export const useDeleteAdminOAuthClient = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof deleteAdminOAuthClient>>,
      TError,
      DeleteAdminOAuthClientMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof deleteAdminOAuthClient>>,
  TError,
  DeleteAdminOAuthClientMutationVariables,
  TContext
> => {
  return useMutation(getDeleteAdminOAuthClientMutationOptions(options), queryClient)
}
