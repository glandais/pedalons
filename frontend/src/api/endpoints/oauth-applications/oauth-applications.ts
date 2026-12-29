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
  AuthorizedApplicationDto,
  ErrorResponse,
  OAuthClientDto,
  OAuthClientListResponse,
  OAuthClientRequest,
  RevokeMyAuthorizedApplicationByClientIdParams,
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
 * As revokeMyAuthorizedApplication, for a client_id that does not fit in a path: the URL of an application described by a metadata document.
 * @summary Withdraw an application's access, by client_id in the query
 */
export const revokeMyAuthorizedApplicationByClientId = (
  params: RevokeMyAuthorizedApplicationByClientIdParams,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<void>(
    { url: `/api/users/me/authorized-applications`, method: 'DELETE', params, signal },
    options
  )
}

export const getRevokeMyAuthorizedApplicationByClientIdMutationKey = () =>
  ['revokeMyAuthorizedApplicationByClientId'] as const

export const getRevokeMyAuthorizedApplicationByClientIdMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof revokeMyAuthorizedApplicationByClientId>>,
    TError,
    RevokeMyAuthorizedApplicationByClientIdMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof revokeMyAuthorizedApplicationByClientId>>,
  TError,
  RevokeMyAuthorizedApplicationByClientIdMutationVariables,
  TContext
> => {
  const mutationKey = getRevokeMyAuthorizedApplicationByClientIdMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof revokeMyAuthorizedApplicationByClientId>>,
    RevokeMyAuthorizedApplicationByClientIdMutationVariables
  > = (props) => {
    const { params } = props ?? {}

    return revokeMyAuthorizedApplicationByClientId(params, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type RevokeMyAuthorizedApplicationByClientIdMutationResult = NonNullable<
  Awaited<ReturnType<typeof revokeMyAuthorizedApplicationByClientId>>
>

export type RevokeMyAuthorizedApplicationByClientIdMutationError = ErrorType<ErrorResponse>
export type RevokeMyAuthorizedApplicationByClientIdMutationVariables = {
  params: RevokeMyAuthorizedApplicationByClientIdParams
}

/**
 * As revokeMyAuthorizedApplication, for a client_id that does not fit in a path: the URL of an application described by a metadata document.
 * @summary Withdraw an application's access, by client_id in the query
 */
export const useRevokeMyAuthorizedApplicationByClientId = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof revokeMyAuthorizedApplicationByClientId>>,
      TError,
      RevokeMyAuthorizedApplicationByClientIdMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof revokeMyAuthorizedApplicationByClientId>>,
  TError,
  RevokeMyAuthorizedApplicationByClientIdMutationVariables,
  TContext
> => {
  return useMutation(
    getRevokeMyAuthorizedApplicationByClientIdMutationOptions(options),
    queryClient
  )
}
/**
 * One line per application the user gave a consent or holds a live access to, most recently used first, with what they accepted. Never who owns the application.
 * @summary List the applications I authorized
 */
export const listMyAuthorizedApplications = (
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<AuthorizedApplicationDto[]>(
    { url: `/api/users/me/authorized-applications`, method: 'GET', signal },
    options
  )
}

export const getListMyAuthorizedApplicationsQueryKey = () => {
  const queryKey = [`/api/users/me/authorized-applications`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof listMyAuthorizedApplications>>,
    ErrorType<ErrorResponse>
  >
}

export const getListMyAuthorizedApplicationsQueryOptions = <
  TData = Awaited<ReturnType<typeof listMyAuthorizedApplications>>,
  TError = ErrorType<ErrorResponse>,
>(options?: {
  query?: Partial<
    UseQueryOptions<Awaited<ReturnType<typeof listMyAuthorizedApplications>>, TError, TData>
  >
  request?: SecondParameter<typeof axiosMutator>
}) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getListMyAuthorizedApplicationsQueryKey()

  const queryFn: QueryFunction<Awaited<ReturnType<typeof listMyAuthorizedApplications>>> = ({
    signal,
  }) => listMyAuthorizedApplications(requestOptions, signal)

  return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
    Awaited<ReturnType<typeof listMyAuthorizedApplications>>,
    TError,
    TData
  > & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyAuthorizedApplications>>, TError>
  }
}

export type ListMyAuthorizedApplicationsQueryResult = NonNullable<
  Awaited<ReturnType<typeof listMyAuthorizedApplications>>
>
export type ListMyAuthorizedApplicationsQueryError = ErrorType<ErrorResponse>

/**
 * One line per application the user gave a consent or holds a live access to, most recently used first, with what they accepted. Never who owns the application.
 * @summary List the applications I authorized
 */
export function useListMyAuthorizedApplications<
  TData = Awaited<ReturnType<typeof listMyAuthorizedApplications>>,
  TError = ErrorType<ErrorResponse>,
>(
  options: {
    query: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listMyAuthorizedApplications>>, TError, TData>
    > &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof listMyAuthorizedApplications>>,
          TError,
          Awaited<ReturnType<typeof listMyAuthorizedApplications>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyAuthorizedApplications>>, TError>
}
/**
 * One line per application the user gave a consent or holds a live access to, most recently used first, with what they accepted. Never who owns the application.
 * @summary List the applications I authorized
 */
export function useListMyAuthorizedApplications<
  TData = Awaited<ReturnType<typeof listMyAuthorizedApplications>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listMyAuthorizedApplications>>, TError, TData>
    > &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof listMyAuthorizedApplications>>,
          TError,
          Awaited<ReturnType<typeof listMyAuthorizedApplications>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyAuthorizedApplications>>, TError>
}
/**
 * One line per application the user gave a consent or holds a live access to, most recently used first, with what they accepted. Never who owns the application.
 * @summary List the applications I authorized
 */
export function useListMyAuthorizedApplications<
  TData = Awaited<ReturnType<typeof listMyAuthorizedApplications>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listMyAuthorizedApplications>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyAuthorizedApplications>>, TError>
}
/**
 * One line per application the user gave a consent or holds a live access to, most recently used first, with what they accepted. Never who owns the application.
 * @summary List the applications I authorized
 */
export function useListMyAuthorizedApplications<
  TData = Awaited<ReturnType<typeof listMyAuthorizedApplications>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listMyAuthorizedApplications>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyAuthorizedApplications>>, TError>
} {
  const queryOptions = getListMyAuthorizedApplicationsQueryOptions(options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyAuthorizedApplications>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * One line per application the user gave a consent or holds a live access to, most recently used first, with what they accepted. Never who owns the application.
 * @summary List the applications I authorized
 */
export const prefetchListMyAuthorizedApplicationsQuery = async <
  TData = Awaited<ReturnType<typeof listMyAuthorizedApplications>>,
  TError = ErrorType<ErrorResponse>,
>(
  queryClient: QueryClient,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listMyAuthorizedApplications>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getListMyAuthorizedApplicationsQueryOptions(options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * Forgets the user's consent, ends every access of theirs to this application and deletes the codes still pending, at once. The application must ask again.
 * @summary Withdraw an application's access
 * @param clientId The application's public client_id
 */
export const revokeMyAuthorizedApplication = (
  clientId: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<void>(
    { url: `/api/users/me/authorized-applications/${clientId}`, method: 'DELETE', signal },
    options
  )
}

export const getRevokeMyAuthorizedApplicationMutationKey = () =>
  ['revokeMyAuthorizedApplication'] as const

export const getRevokeMyAuthorizedApplicationMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof revokeMyAuthorizedApplication>>,
    TError,
    RevokeMyAuthorizedApplicationMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof revokeMyAuthorizedApplication>>,
  TError,
  RevokeMyAuthorizedApplicationMutationVariables,
  TContext
> => {
  const mutationKey = getRevokeMyAuthorizedApplicationMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof revokeMyAuthorizedApplication>>,
    RevokeMyAuthorizedApplicationMutationVariables
  > = (props) => {
    const { clientId } = props ?? {}

    return revokeMyAuthorizedApplication(clientId, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type RevokeMyAuthorizedApplicationMutationResult = NonNullable<
  Awaited<ReturnType<typeof revokeMyAuthorizedApplication>>
>

export type RevokeMyAuthorizedApplicationMutationError = ErrorType<ErrorResponse>
export type RevokeMyAuthorizedApplicationMutationVariables = {
  /** The application's public client_id */
  clientId: string
}

/**
 * Forgets the user's consent, ends every access of theirs to this application and deletes the codes still pending, at once. The application must ask again.
 * @summary Withdraw an application's access
 */
export const useRevokeMyAuthorizedApplication = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof revokeMyAuthorizedApplication>>,
      TError,
      RevokeMyAuthorizedApplicationMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof revokeMyAuthorizedApplication>>,
  TError,
  RevokeMyAuthorizedApplicationMutationVariables,
  TContext
> => {
  return useMutation(getRevokeMyAuthorizedApplicationMutationOptions(options), queryClient)
}
/**
 * Newest first, with the limits that apply and the OpenID Connect discovery address of this site.
 * @summary List the applications I declared
 */
export const listMyOAuthClients = (
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<OAuthClientListResponse>(
    { url: `/api/users/me/oauth-clients`, method: 'GET', signal },
    options
  )
}

export const getListMyOAuthClientsQueryKey = () => {
  const queryKey = [`/api/users/me/oauth-clients`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof listMyOAuthClients>>,
    ErrorType<ErrorResponse>
  >
}

export const getListMyOAuthClientsQueryOptions = <
  TData = Awaited<ReturnType<typeof listMyOAuthClients>>,
  TError = ErrorType<ErrorResponse>,
>(options?: {
  query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listMyOAuthClients>>, TError, TData>>
  request?: SecondParameter<typeof axiosMutator>
}) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getListMyOAuthClientsQueryKey()

  const queryFn: QueryFunction<Awaited<ReturnType<typeof listMyOAuthClients>>> = ({ signal }) =>
    listMyOAuthClients(requestOptions, signal)

  return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
    Awaited<ReturnType<typeof listMyOAuthClients>>,
    TError,
    TData
  > & { queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyOAuthClients>>, TError> }
}

export type ListMyOAuthClientsQueryResult = NonNullable<
  Awaited<ReturnType<typeof listMyOAuthClients>>
>
export type ListMyOAuthClientsQueryError = ErrorType<ErrorResponse>

/**
 * Newest first, with the limits that apply and the OpenID Connect discovery address of this site.
 * @summary List the applications I declared
 */
export function useListMyOAuthClients<
  TData = Awaited<ReturnType<typeof listMyOAuthClients>>,
  TError = ErrorType<ErrorResponse>,
>(
  options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof listMyOAuthClients>>, TError, TData>> &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof listMyOAuthClients>>,
          TError,
          Awaited<ReturnType<typeof listMyOAuthClients>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyOAuthClients>>, TError>
}
/**
 * Newest first, with the limits that apply and the OpenID Connect discovery address of this site.
 * @summary List the applications I declared
 */
export function useListMyOAuthClients<
  TData = Awaited<ReturnType<typeof listMyOAuthClients>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listMyOAuthClients>>, TError, TData>
    > &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof listMyOAuthClients>>,
          TError,
          Awaited<ReturnType<typeof listMyOAuthClients>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyOAuthClients>>, TError>
}
/**
 * Newest first, with the limits that apply and the OpenID Connect discovery address of this site.
 * @summary List the applications I declared
 */
export function useListMyOAuthClients<
  TData = Awaited<ReturnType<typeof listMyOAuthClients>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listMyOAuthClients>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyOAuthClients>>, TError>
}
/**
 * Newest first, with the limits that apply and the OpenID Connect discovery address of this site.
 * @summary List the applications I declared
 */
export function useListMyOAuthClients<
  TData = Awaited<ReturnType<typeof listMyOAuthClients>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listMyOAuthClients>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyOAuthClients>>, TError>
} {
  const queryOptions = getListMyOAuthClientsQueryOptions(options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyOAuthClients>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * Newest first, with the limits that apply and the OpenID Connect discovery address of this site.
 * @summary List the applications I declared
 */
export const prefetchListMyOAuthClientsQuery = async <
  TData = Awaited<ReturnType<typeof listMyOAuthClients>>,
  TError = ErrorType<ErrorResponse>,
>(
  queryClient: QueryClient,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listMyOAuthClients>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getListMyOAuthClientsQueryOptions(options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * Generates its client_id. Ten applications per account at most, one to five return addresses each (https, http://127.0.0.1 or http://[::1], or a private scheme named after a reversed domain), compared exactly at authorization.
 * @summary Declare an application
 */
export const createMyOAuthClient = (
  oAuthClientRequest: BodyType<OAuthClientRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<OAuthClientDto>(
    {
      url: `/api/users/me/oauth-clients`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: oAuthClientRequest,
      signal,
    },
    options
  )
}

export const getCreateMyOAuthClientMutationKey = () => ['createMyOAuthClient'] as const

export const getCreateMyOAuthClientMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof createMyOAuthClient>>,
    TError,
    CreateMyOAuthClientMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof createMyOAuthClient>>,
  TError,
  CreateMyOAuthClientMutationVariables,
  TContext
> => {
  const mutationKey = getCreateMyOAuthClientMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof createMyOAuthClient>>,
    CreateMyOAuthClientMutationVariables
  > = (props) => {
    const { data } = props ?? {}

    return createMyOAuthClient(data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type CreateMyOAuthClientMutationResult = NonNullable<
  Awaited<ReturnType<typeof createMyOAuthClient>>
>
export type CreateMyOAuthClientMutationBody = BodyType<OAuthClientRequest>
export type CreateMyOAuthClientMutationError = ErrorType<ErrorResponse>
export type CreateMyOAuthClientMutationVariables = { data: BodyType<OAuthClientRequest> }

/**
 * Generates its client_id. Ten applications per account at most, one to five return addresses each (https, http://127.0.0.1 or http://[::1], or a private scheme named after a reversed domain), compared exactly at authorization.
 * @summary Declare an application
 */
export const useCreateMyOAuthClient = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof createMyOAuthClient>>,
      TError,
      CreateMyOAuthClientMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof createMyOAuthClient>>,
  TError,
  CreateMyOAuthClientMutationVariables,
  TContext
> => {
  return useMutation(getCreateMyOAuthClientMutationOptions(options), queryClient)
}
/**
 * The client_id never changes. Accesses already given stay; a code waiting for a removed address fails at the exchange.
 * @summary Change an application's name or return addresses
 * @param oauthClientId Application ID (TSID), not its client_id
 */
export const updateMyOAuthClient = (
  oauthClientId: string,
  oAuthClientRequest: BodyType<OAuthClientRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<OAuthClientDto>(
    {
      url: `/api/users/me/oauth-clients/${oauthClientId}`,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      data: oAuthClientRequest,
      signal,
    },
    options
  )
}

export const getUpdateMyOAuthClientMutationKey = () => ['updateMyOAuthClient'] as const

export const getUpdateMyOAuthClientMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof updateMyOAuthClient>>,
    TError,
    UpdateMyOAuthClientMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof updateMyOAuthClient>>,
  TError,
  UpdateMyOAuthClientMutationVariables,
  TContext
> => {
  const mutationKey = getUpdateMyOAuthClientMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof updateMyOAuthClient>>,
    UpdateMyOAuthClientMutationVariables
  > = (props) => {
    const { oauthClientId, data } = props ?? {}

    return updateMyOAuthClient(oauthClientId, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type UpdateMyOAuthClientMutationResult = NonNullable<
  Awaited<ReturnType<typeof updateMyOAuthClient>>
>
export type UpdateMyOAuthClientMutationBody = BodyType<OAuthClientRequest>
export type UpdateMyOAuthClientMutationError = ErrorType<ErrorResponse>
export type UpdateMyOAuthClientMutationVariables = {
  /** Application ID (TSID), not its client_id */
  oauthClientId: string
  data: BodyType<OAuthClientRequest>
}

/**
 * The client_id never changes. Accesses already given stay; a code waiting for a removed address fails at the exchange.
 * @summary Change an application's name or return addresses
 */
export const useUpdateMyOAuthClient = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof updateMyOAuthClient>>,
      TError,
      UpdateMyOAuthClientMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof updateMyOAuthClient>>,
  TError,
  UpdateMyOAuthClientMutationVariables,
  TContext
> => {
  return useMutation(getUpdateMyOAuthClientMutationOptions(options), queryClient)
}
/**
 * Ends every access it opened and deletes the codes it issued, at once. Its client_id is never reused.
 * @summary Delete an application
 * @param oauthClientId Application ID (TSID), not its client_id
 */
export const deleteMyOAuthClient = (
  oauthClientId: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<void>(
    { url: `/api/users/me/oauth-clients/${oauthClientId}`, method: 'DELETE', signal },
    options
  )
}

export const getDeleteMyOAuthClientMutationKey = () => ['deleteMyOAuthClient'] as const

export const getDeleteMyOAuthClientMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof deleteMyOAuthClient>>,
    TError,
    DeleteMyOAuthClientMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof deleteMyOAuthClient>>,
  TError,
  DeleteMyOAuthClientMutationVariables,
  TContext
> => {
  const mutationKey = getDeleteMyOAuthClientMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof deleteMyOAuthClient>>,
    DeleteMyOAuthClientMutationVariables
  > = (props) => {
    const { oauthClientId } = props ?? {}

    return deleteMyOAuthClient(oauthClientId, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type DeleteMyOAuthClientMutationResult = NonNullable<
  Awaited<ReturnType<typeof deleteMyOAuthClient>>
>

export type DeleteMyOAuthClientMutationError = ErrorType<ErrorResponse>
export type DeleteMyOAuthClientMutationVariables = {
  /** Application ID (TSID), not its client_id */
  oauthClientId: string
}

/**
 * Ends every access it opened and deletes the codes it issued, at once. Its client_id is never reused.
 * @summary Delete an application
 */
export const useDeleteMyOAuthClient = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof deleteMyOAuthClient>>,
      TError,
      DeleteMyOAuthClientMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof deleteMyOAuthClient>>,
  TError,
  DeleteMyOAuthClientMutationVariables,
  TContext
> => {
  return useMutation(getDeleteMyOAuthClientMutationOptions(options), queryClient)
}
