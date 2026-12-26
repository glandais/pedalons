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
  JsonWebKeySetDto,
  OAuthAuthorizationRequestDto,
  OAuthAuthorizeRequest,
  OAuthAuthorizeResponse,
  OAuthErrorResponse,
  OAuthReauthenticationRequest,
  OAuthReauthenticationResponse,
  OAuthServerMetadata,
  OAuthTokenResponse,
  OauthAuthorizationRequestParams,
  OauthRevokeBody,
  OauthTokenBody,
  OidcUserInfoResponse,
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
 * The same document as the OpenID Connect one, at the path of RFC 8414.
 * @summary OAuth 2.0 authorization server metadata
 */
export const oauthAuthorizationServerMetadata = (
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<OAuthServerMetadata>(
    { url: `/.well-known/oauth-authorization-server`, method: 'GET', signal },
    options
  )
}

export const getOauthAuthorizationServerMetadataQueryKey = () => {
  const queryKey = [`/.well-known/oauth-authorization-server`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>,
    ErrorType<ErrorResponse>
  >
}

export const getOauthAuthorizationServerMetadataQueryOptions = <
  TData = Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>,
  TError = ErrorType<ErrorResponse>,
>(options?: {
  query?: Partial<
    UseQueryOptions<Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>, TError, TData>
  >
  request?: SecondParameter<typeof axiosMutator>
}) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getOauthAuthorizationServerMetadataQueryKey()

  const queryFn: QueryFunction<Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>> = ({
    signal,
  }) => oauthAuthorizationServerMetadata(requestOptions, signal)

  return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
    Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>,
    TError,
    TData
  > & {
    queryKey: DataTag<
      QueryKey,
      Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>,
      TError
    >
  }
}

export type OauthAuthorizationServerMetadataQueryResult = NonNullable<
  Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>
>
export type OauthAuthorizationServerMetadataQueryError = ErrorType<ErrorResponse>

/**
 * The same document as the OpenID Connect one, at the path of RFC 8414.
 * @summary OAuth 2.0 authorization server metadata
 */
export function useOauthAuthorizationServerMetadata<
  TData = Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>,
  TError = ErrorType<ErrorResponse>,
>(
  options: {
    query: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>, TError, TData>
    > &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>,
          TError,
          Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>, TError>
}
/**
 * The same document as the OpenID Connect one, at the path of RFC 8414.
 * @summary OAuth 2.0 authorization server metadata
 */
export function useOauthAuthorizationServerMetadata<
  TData = Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>, TError, TData>
    > &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>,
          TError,
          Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>, TError>
}
/**
 * The same document as the OpenID Connect one, at the path of RFC 8414.
 * @summary OAuth 2.0 authorization server metadata
 */
export function useOauthAuthorizationServerMetadata<
  TData = Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>, TError>
}
/**
 * The same document as the OpenID Connect one, at the path of RFC 8414.
 * @summary OAuth 2.0 authorization server metadata
 */
export function useOauthAuthorizationServerMetadata<
  TData = Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>, TError>
} {
  const queryOptions = getOauthAuthorizationServerMetadataQueryOptions(options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<
      QueryKey,
      Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>,
      TError
    >
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * The same document as the OpenID Connect one, at the path of RFC 8414.
 * @summary OAuth 2.0 authorization server metadata
 */
export const prefetchOauthAuthorizationServerMetadataQuery = async <
  TData = Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>,
  TError = ErrorType<ErrorResponse>,
>(
  queryClient: QueryClient,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof oauthAuthorizationServerMetadata>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getOauthAuthorizationServerMetadataQueryOptions(options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * The endpoints, the signing keys and the capabilities of the authorization server of the domain the request names (OpenID Connect Discovery 1.0).
 * @summary OpenID Connect discovery document
 */
export const openidConfiguration = (
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<OAuthServerMetadata>(
    { url: `/.well-known/openid-configuration`, method: 'GET', signal },
    options
  )
}

export const getOpenidConfigurationQueryKey = () => {
  const queryKey = [`/.well-known/openid-configuration`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof openidConfiguration>>,
    ErrorType<ErrorResponse>
  >
}

export const getOpenidConfigurationQueryOptions = <
  TData = Awaited<ReturnType<typeof openidConfiguration>>,
  TError = ErrorType<ErrorResponse>,
>(options?: {
  query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof openidConfiguration>>, TError, TData>>
  request?: SecondParameter<typeof axiosMutator>
}) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getOpenidConfigurationQueryKey()

  const queryFn: QueryFunction<Awaited<ReturnType<typeof openidConfiguration>>> = ({ signal }) =>
    openidConfiguration(requestOptions, signal)

  return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
    Awaited<ReturnType<typeof openidConfiguration>>,
    TError,
    TData
  > & { queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof openidConfiguration>>, TError> }
}

export type OpenidConfigurationQueryResult = NonNullable<
  Awaited<ReturnType<typeof openidConfiguration>>
>
export type OpenidConfigurationQueryError = ErrorType<ErrorResponse>

/**
 * The endpoints, the signing keys and the capabilities of the authorization server of the domain the request names (OpenID Connect Discovery 1.0).
 * @summary OpenID Connect discovery document
 */
export function useOpenidConfiguration<
  TData = Awaited<ReturnType<typeof openidConfiguration>>,
  TError = ErrorType<ErrorResponse>,
>(
  options: {
    query: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof openidConfiguration>>, TError, TData>
    > &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof openidConfiguration>>,
          TError,
          Awaited<ReturnType<typeof openidConfiguration>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof openidConfiguration>>, TError>
}
/**
 * The endpoints, the signing keys and the capabilities of the authorization server of the domain the request names (OpenID Connect Discovery 1.0).
 * @summary OpenID Connect discovery document
 */
export function useOpenidConfiguration<
  TData = Awaited<ReturnType<typeof openidConfiguration>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof openidConfiguration>>, TError, TData>
    > &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof openidConfiguration>>,
          TError,
          Awaited<ReturnType<typeof openidConfiguration>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof openidConfiguration>>, TError>
}
/**
 * The endpoints, the signing keys and the capabilities of the authorization server of the domain the request names (OpenID Connect Discovery 1.0).
 * @summary OpenID Connect discovery document
 */
export function useOpenidConfiguration<
  TData = Awaited<ReturnType<typeof openidConfiguration>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof openidConfiguration>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof openidConfiguration>>, TError>
}
/**
 * The endpoints, the signing keys and the capabilities of the authorization server of the domain the request names (OpenID Connect Discovery 1.0).
 * @summary OpenID Connect discovery document
 */
export function useOpenidConfiguration<
  TData = Awaited<ReturnType<typeof openidConfiguration>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof openidConfiguration>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof openidConfiguration>>, TError>
} {
  const queryOptions = getOpenidConfigurationQueryOptions(options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof openidConfiguration>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * The endpoints, the signing keys and the capabilities of the authorization server of the domain the request names (OpenID Connect Discovery 1.0).
 * @summary OpenID Connect discovery document
 */
export const prefetchOpenidConfigurationQuery = async <
  TData = Awaited<ReturnType<typeof openidConfiguration>>,
  TError = ErrorType<ErrorResponse>,
>(
  queryClient: QueryClient,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof openidConfiguration>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getOpenidConfigurationQueryOptions(options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * Called by the site's consent screen once the signed-in user pressed « Autoriser »: mints a single-use authorization code and returns the redirect_uri to send the browser to. Not for applications — they send the browser to /oauth/authorize. Remembers what the member accepted from the application; with remembered=true, approves from that consent without a screen. A body without scope is refused (OAUTH_SCOPE_INVALID). prompt, maxAge and reauthentication are those of the request: what GET checks about the sign-in is checked again, before anything is written, and fails with OAUTH_REAUTHENTICATION_REQUIRED, with prompt=none too.
 * @summary Approve an OAuth authorization request
 */
export const oauthAuthorize = (
  oAuthAuthorizeRequest: BodyType<OAuthAuthorizeRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<OAuthAuthorizeResponse>(
    {
      url: `/api/oauth/authorize`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: oAuthAuthorizeRequest,
      signal,
    },
    options
  )
}

export const getOauthAuthorizeMutationKey = () => ['oauthAuthorize'] as const

export const getOauthAuthorizeMutationOptions = <
  TError = ErrorType<ErrorResponse | void>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof oauthAuthorize>>,
    TError,
    OauthAuthorizeMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof oauthAuthorize>>,
  TError,
  OauthAuthorizeMutationVariables,
  TContext
> => {
  const mutationKey = getOauthAuthorizeMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof oauthAuthorize>>,
    OauthAuthorizeMutationVariables
  > = (props) => {
    const { data } = props ?? {}

    return oauthAuthorize(data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type OauthAuthorizeMutationResult = NonNullable<Awaited<ReturnType<typeof oauthAuthorize>>>
export type OauthAuthorizeMutationBody = BodyType<OAuthAuthorizeRequest>
export type OauthAuthorizeMutationError = ErrorType<ErrorResponse | void>
export type OauthAuthorizeMutationVariables = { data: BodyType<OAuthAuthorizeRequest> }

/**
 * Called by the site's consent screen once the signed-in user pressed « Autoriser »: mints a single-use authorization code and returns the redirect_uri to send the browser to. Not for applications — they send the browser to /oauth/authorize. Remembers what the member accepted from the application; with remembered=true, approves from that consent without a screen. A body without scope is refused (OAUTH_SCOPE_INVALID). prompt, maxAge and reauthentication are those of the request: what GET checks about the sign-in is checked again, before anything is written, and fails with OAUTH_REAUTHENTICATION_REQUIRED, with prompt=none too.
 * @summary Approve an OAuth authorization request
 */
export const useOauthAuthorize = <TError = ErrorType<ErrorResponse | void>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof oauthAuthorize>>,
      TError,
      OauthAuthorizeMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof oauthAuthorize>>,
  TError,
  OauthAuthorizeMutationVariables,
  TContext
> => {
  return useMutation(getOauthAuthorizeMutationOptions(options), queryClient)
}
/**
 * Called by the consent screens of the site and the app with the query parameters the application put on /oauth/authorize. Answers what to show — the registered name, the return address found among the registered ones, the scopes — and where a refusal sends the browser. An unknown client or an unregistered redirect_uri is an error shown in place: nothing is ever sent to that address (RFC 6749 §4.1.2.1). A malformed request is shown in place too, never redirected: so is a scope that is absent, empty or unknown (OAUTH_SCOPE_INVALID), a prompt that is not none, login or consent (OAUTH_REQUEST_UNSUPPORTED) and a max_age that is not one to ten digits (BAD_REQUEST). A signed-in member whose sign-in is not the one asked for (prompt=login, or max_age gone by) gets OAUTH_REAUTHENTICATION_REQUIRED, checked after everything else: take a ticket (POST /api/oauth/reauthentication), sign in again, then read the request again with it as reauthentication; with prompt=none, the decision sends login_required back instead. The decision says whether to ask the member (ASK), to approve without a screen because they already agreed to all of it (ISSUE), or, with prompt=none, to send the browser back with an error (RETURN_ERROR when they approved this application before, OFFER_RETURN with a card and a click otherwise). Needs a signed-in member, except with prompt=none, which is answered without one (OFFER_RETURN, login_required).
 * @summary Read an OAuth authorization request before showing it
 */
export const oauthAuthorizationRequest = (
  params?: OauthAuthorizationRequestParams,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<OAuthAuthorizationRequestDto>(
    { url: `/api/oauth/authorize`, method: 'GET', params, signal },
    options
  )
}

export const getOauthAuthorizationRequestQueryKey = (params?: OauthAuthorizationRequestParams) => {
  const queryKey = [`/api/oauth/authorize`, ...(params ? [params] : [])] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof oauthAuthorizationRequest>>,
    ErrorType<ErrorResponse>
  >
}

export const getOauthAuthorizationRequestQueryOptions = <
  TData = Awaited<ReturnType<typeof oauthAuthorizationRequest>>,
  TError = ErrorType<ErrorResponse>,
>(
  params?: OauthAuthorizationRequestParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof oauthAuthorizationRequest>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getOauthAuthorizationRequestQueryKey(params)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof oauthAuthorizationRequest>>> = ({
    signal,
  }) => oauthAuthorizationRequest(params, requestOptions, signal)

  return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
    Awaited<ReturnType<typeof oauthAuthorizationRequest>>,
    TError,
    TData
  > & { queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthAuthorizationRequest>>, TError> }
}

export type OauthAuthorizationRequestQueryResult = NonNullable<
  Awaited<ReturnType<typeof oauthAuthorizationRequest>>
>
export type OauthAuthorizationRequestQueryError = ErrorType<ErrorResponse>

/**
 * Called by the consent screens of the site and the app with the query parameters the application put on /oauth/authorize. Answers what to show — the registered name, the return address found among the registered ones, the scopes — and where a refusal sends the browser. An unknown client or an unregistered redirect_uri is an error shown in place: nothing is ever sent to that address (RFC 6749 §4.1.2.1). A malformed request is shown in place too, never redirected: so is a scope that is absent, empty or unknown (OAUTH_SCOPE_INVALID), a prompt that is not none, login or consent (OAUTH_REQUEST_UNSUPPORTED) and a max_age that is not one to ten digits (BAD_REQUEST). A signed-in member whose sign-in is not the one asked for (prompt=login, or max_age gone by) gets OAUTH_REAUTHENTICATION_REQUIRED, checked after everything else: take a ticket (POST /api/oauth/reauthentication), sign in again, then read the request again with it as reauthentication; with prompt=none, the decision sends login_required back instead. The decision says whether to ask the member (ASK), to approve without a screen because they already agreed to all of it (ISSUE), or, with prompt=none, to send the browser back with an error (RETURN_ERROR when they approved this application before, OFFER_RETURN with a card and a click otherwise). Needs a signed-in member, except with prompt=none, which is answered without one (OFFER_RETURN, login_required).
 * @summary Read an OAuth authorization request before showing it
 */
export function useOauthAuthorizationRequest<
  TData = Awaited<ReturnType<typeof oauthAuthorizationRequest>>,
  TError = ErrorType<ErrorResponse>,
>(
  params: undefined | OauthAuthorizationRequestParams,
  options: {
    query: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof oauthAuthorizationRequest>>, TError, TData>
    > &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof oauthAuthorizationRequest>>,
          TError,
          Awaited<ReturnType<typeof oauthAuthorizationRequest>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthAuthorizationRequest>>, TError>
}
/**
 * Called by the consent screens of the site and the app with the query parameters the application put on /oauth/authorize. Answers what to show — the registered name, the return address found among the registered ones, the scopes — and where a refusal sends the browser. An unknown client or an unregistered redirect_uri is an error shown in place: nothing is ever sent to that address (RFC 6749 §4.1.2.1). A malformed request is shown in place too, never redirected: so is a scope that is absent, empty or unknown (OAUTH_SCOPE_INVALID), a prompt that is not none, login or consent (OAUTH_REQUEST_UNSUPPORTED) and a max_age that is not one to ten digits (BAD_REQUEST). A signed-in member whose sign-in is not the one asked for (prompt=login, or max_age gone by) gets OAUTH_REAUTHENTICATION_REQUIRED, checked after everything else: take a ticket (POST /api/oauth/reauthentication), sign in again, then read the request again with it as reauthentication; with prompt=none, the decision sends login_required back instead. The decision says whether to ask the member (ASK), to approve without a screen because they already agreed to all of it (ISSUE), or, with prompt=none, to send the browser back with an error (RETURN_ERROR when they approved this application before, OFFER_RETURN with a card and a click otherwise). Needs a signed-in member, except with prompt=none, which is answered without one (OFFER_RETURN, login_required).
 * @summary Read an OAuth authorization request before showing it
 */
export function useOauthAuthorizationRequest<
  TData = Awaited<ReturnType<typeof oauthAuthorizationRequest>>,
  TError = ErrorType<ErrorResponse>,
>(
  params?: OauthAuthorizationRequestParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof oauthAuthorizationRequest>>, TError, TData>
    > &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof oauthAuthorizationRequest>>,
          TError,
          Awaited<ReturnType<typeof oauthAuthorizationRequest>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthAuthorizationRequest>>, TError>
}
/**
 * Called by the consent screens of the site and the app with the query parameters the application put on /oauth/authorize. Answers what to show — the registered name, the return address found among the registered ones, the scopes — and where a refusal sends the browser. An unknown client or an unregistered redirect_uri is an error shown in place: nothing is ever sent to that address (RFC 6749 §4.1.2.1). A malformed request is shown in place too, never redirected: so is a scope that is absent, empty or unknown (OAUTH_SCOPE_INVALID), a prompt that is not none, login or consent (OAUTH_REQUEST_UNSUPPORTED) and a max_age that is not one to ten digits (BAD_REQUEST). A signed-in member whose sign-in is not the one asked for (prompt=login, or max_age gone by) gets OAUTH_REAUTHENTICATION_REQUIRED, checked after everything else: take a ticket (POST /api/oauth/reauthentication), sign in again, then read the request again with it as reauthentication; with prompt=none, the decision sends login_required back instead. The decision says whether to ask the member (ASK), to approve without a screen because they already agreed to all of it (ISSUE), or, with prompt=none, to send the browser back with an error (RETURN_ERROR when they approved this application before, OFFER_RETURN with a card and a click otherwise). Needs a signed-in member, except with prompt=none, which is answered without one (OFFER_RETURN, login_required).
 * @summary Read an OAuth authorization request before showing it
 */
export function useOauthAuthorizationRequest<
  TData = Awaited<ReturnType<typeof oauthAuthorizationRequest>>,
  TError = ErrorType<ErrorResponse>,
>(
  params?: OauthAuthorizationRequestParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof oauthAuthorizationRequest>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthAuthorizationRequest>>, TError>
}
/**
 * Called by the consent screens of the site and the app with the query parameters the application put on /oauth/authorize. Answers what to show — the registered name, the return address found among the registered ones, the scopes — and where a refusal sends the browser. An unknown client or an unregistered redirect_uri is an error shown in place: nothing is ever sent to that address (RFC 6749 §4.1.2.1). A malformed request is shown in place too, never redirected: so is a scope that is absent, empty or unknown (OAUTH_SCOPE_INVALID), a prompt that is not none, login or consent (OAUTH_REQUEST_UNSUPPORTED) and a max_age that is not one to ten digits (BAD_REQUEST). A signed-in member whose sign-in is not the one asked for (prompt=login, or max_age gone by) gets OAUTH_REAUTHENTICATION_REQUIRED, checked after everything else: take a ticket (POST /api/oauth/reauthentication), sign in again, then read the request again with it as reauthentication; with prompt=none, the decision sends login_required back instead. The decision says whether to ask the member (ASK), to approve without a screen because they already agreed to all of it (ISSUE), or, with prompt=none, to send the browser back with an error (RETURN_ERROR when they approved this application before, OFFER_RETURN with a card and a click otherwise). Needs a signed-in member, except with prompt=none, which is answered without one (OFFER_RETURN, login_required).
 * @summary Read an OAuth authorization request before showing it
 */
export function useOauthAuthorizationRequest<
  TData = Awaited<ReturnType<typeof oauthAuthorizationRequest>>,
  TError = ErrorType<ErrorResponse>,
>(
  params?: OauthAuthorizationRequestParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof oauthAuthorizationRequest>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthAuthorizationRequest>>, TError>
} {
  const queryOptions = getOauthAuthorizationRequestQueryOptions(params, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthAuthorizationRequest>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * Called by the consent screens of the site and the app with the query parameters the application put on /oauth/authorize. Answers what to show — the registered name, the return address found among the registered ones, the scopes — and where a refusal sends the browser. An unknown client or an unregistered redirect_uri is an error shown in place: nothing is ever sent to that address (RFC 6749 §4.1.2.1). A malformed request is shown in place too, never redirected: so is a scope that is absent, empty or unknown (OAUTH_SCOPE_INVALID), a prompt that is not none, login or consent (OAUTH_REQUEST_UNSUPPORTED) and a max_age that is not one to ten digits (BAD_REQUEST). A signed-in member whose sign-in is not the one asked for (prompt=login, or max_age gone by) gets OAUTH_REAUTHENTICATION_REQUIRED, checked after everything else: take a ticket (POST /api/oauth/reauthentication), sign in again, then read the request again with it as reauthentication; with prompt=none, the decision sends login_required back instead. The decision says whether to ask the member (ASK), to approve without a screen because they already agreed to all of it (ISSUE), or, with prompt=none, to send the browser back with an error (RETURN_ERROR when they approved this application before, OFFER_RETURN with a card and a click otherwise). Needs a signed-in member, except with prompt=none, which is answered without one (OFFER_RETURN, login_required).
 * @summary Read an OAuth authorization request before showing it
 */
export const prefetchOauthAuthorizationRequestQuery = async <
  TData = Awaited<ReturnType<typeof oauthAuthorizationRequest>>,
  TError = ErrorType<ErrorResponse>,
>(
  queryClient: QueryClient,
  params?: OauthAuthorizationRequestParams,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof oauthAuthorizationRequest>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getOauthAuthorizationRequestQueryOptions(params, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * JSON Web Key Set (RFC 7517) of the keys that sign the id_token. Cacheable for five minutes: a key is published at least twice that before it signs.
 * @summary The public keys that verify the tokens
 */
export const oauthJwks = (options?: SecondParameter<typeof axiosMutator>, signal?: AbortSignal) => {
  return axiosMutator<JsonWebKeySetDto>({ url: `/api/oauth/jwks`, method: 'GET', signal }, options)
}

export const getOauthJwksQueryKey = () => {
  const queryKey = [`/api/oauth/jwks`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof oauthJwks>>,
    ErrorType<unknown>
  >
}

export const getOauthJwksQueryOptions = <
  TData = Awaited<ReturnType<typeof oauthJwks>>,
  TError = ErrorType<unknown>,
>(options?: {
  query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof oauthJwks>>, TError, TData>>
  request?: SecondParameter<typeof axiosMutator>
}) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getOauthJwksQueryKey()

  const queryFn: QueryFunction<Awaited<ReturnType<typeof oauthJwks>>> = ({ signal }) =>
    oauthJwks(requestOptions, signal)

  return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
    Awaited<ReturnType<typeof oauthJwks>>,
    TError,
    TData
  > & { queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthJwks>>, TError> }
}

export type OauthJwksQueryResult = NonNullable<Awaited<ReturnType<typeof oauthJwks>>>
export type OauthJwksQueryError = ErrorType<unknown>

/**
 * JSON Web Key Set (RFC 7517) of the keys that sign the id_token. Cacheable for five minutes: a key is published at least twice that before it signs.
 * @summary The public keys that verify the tokens
 */
export function useOauthJwks<
  TData = Awaited<ReturnType<typeof oauthJwks>>,
  TError = ErrorType<unknown>,
>(
  options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof oauthJwks>>, TError, TData>> &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof oauthJwks>>,
          TError,
          Awaited<ReturnType<typeof oauthJwks>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthJwks>>, TError>
}
/**
 * JSON Web Key Set (RFC 7517) of the keys that sign the id_token. Cacheable for five minutes: a key is published at least twice that before it signs.
 * @summary The public keys that verify the tokens
 */
export function useOauthJwks<
  TData = Awaited<ReturnType<typeof oauthJwks>>,
  TError = ErrorType<unknown>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof oauthJwks>>, TError, TData>> &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof oauthJwks>>,
          TError,
          Awaited<ReturnType<typeof oauthJwks>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthJwks>>, TError>
}
/**
 * JSON Web Key Set (RFC 7517) of the keys that sign the id_token. Cacheable for five minutes: a key is published at least twice that before it signs.
 * @summary The public keys that verify the tokens
 */
export function useOauthJwks<
  TData = Awaited<ReturnType<typeof oauthJwks>>,
  TError = ErrorType<unknown>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof oauthJwks>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthJwks>>, TError>
}
/**
 * JSON Web Key Set (RFC 7517) of the keys that sign the id_token. Cacheable for five minutes: a key is published at least twice that before it signs.
 * @summary The public keys that verify the tokens
 */
export function useOauthJwks<
  TData = Awaited<ReturnType<typeof oauthJwks>>,
  TError = ErrorType<unknown>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof oauthJwks>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthJwks>>, TError>
} {
  const queryOptions = getOauthJwksQueryOptions(options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthJwks>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * JSON Web Key Set (RFC 7517) of the keys that sign the id_token. Cacheable for five minutes: a key is published at least twice that before it signs.
 * @summary The public keys that verify the tokens
 */
export const prefetchOauthJwksQuery = async <
  TData = Awaited<ReturnType<typeof oauthJwks>>,
  TError = ErrorType<unknown>,
>(
  queryClient: QueryClient,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof oauthJwks>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getOauthJwksQueryOptions(options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * Called by the consent screens of the site and the app for a request with prompt=login or max_age, before the person signs in: it records when the request was seen, so that a sign-in made after can be told from an earlier one. Open without a session, so that a person not signed in signs in once. The ticket is bound to the parameters sent and to the site's domain, names nobody and is good for 15 minutes. Neither the client nor its document is read, and nothing is said of them.
 * @summary Take the ticket of a request that asks for a new sign-in
 */
export const oauthReauthentication = (
  oAuthReauthenticationRequest: BodyType<OAuthReauthenticationRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<OAuthReauthenticationResponse>(
    {
      url: `/api/oauth/reauthentication`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: oAuthReauthenticationRequest,
      signal,
    },
    options
  )
}

export const getOauthReauthenticationMutationKey = () => ['oauthReauthentication'] as const

export const getOauthReauthenticationMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof oauthReauthentication>>,
    TError,
    OauthReauthenticationMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof oauthReauthentication>>,
  TError,
  OauthReauthenticationMutationVariables,
  TContext
> => {
  const mutationKey = getOauthReauthenticationMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof oauthReauthentication>>,
    OauthReauthenticationMutationVariables
  > = (props) => {
    const { data } = props ?? {}

    return oauthReauthentication(data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type OauthReauthenticationMutationResult = NonNullable<
  Awaited<ReturnType<typeof oauthReauthentication>>
>
export type OauthReauthenticationMutationBody = BodyType<OAuthReauthenticationRequest>
export type OauthReauthenticationMutationError = ErrorType<ErrorResponse>
export type OauthReauthenticationMutationVariables = {
  data: BodyType<OAuthReauthenticationRequest>
}

/**
 * Called by the consent screens of the site and the app for a request with prompt=login or max_age, before the person signs in: it records when the request was seen, so that a sign-in made after can be told from an earlier one. Open without a session, so that a person not signed in signs in once. The ticket is bound to the parameters sent and to the site's domain, names nobody and is good for 15 minutes. Neither the client nor its document is read, and nothing is said of them.
 * @summary Take the ticket of a request that asks for a new sign-in
 */
export const useOauthReauthentication = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof oauthReauthentication>>,
      TError,
      OauthReauthenticationMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof oauthReauthentication>>,
  TError,
  OauthReauthenticationMutationVariables,
  TContext
> => {
  return useMutation(getOauthReauthenticationMutationOptions(options), queryClient)
}
/**
 * RFC 7009, form-encoded: token is the application's refresh token or access token. Answers 200 with no body whatever the token, so nothing tells whether it was valid. Only the access of an application is ended; a token of the site, the app or a device is left alone. token_type_hint is accepted and ignored. client_id, when sent, must be the application's.
 * @summary Revoke an application's access
 */
export const oauthRevoke = (
  oauthRevokeBody: BodyType<OauthRevokeBody>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  const formUrlEncoded = new URLSearchParams()
  if (oauthRevokeBody.token !== undefined) {
    formUrlEncoded.append(`token`, oauthRevokeBody.token)
  }
  if (oauthRevokeBody.token_type_hint !== undefined) {
    formUrlEncoded.append(`token_type_hint`, oauthRevokeBody.token_type_hint)
  }
  if (oauthRevokeBody.client_id !== undefined) {
    formUrlEncoded.append(`client_id`, oauthRevokeBody.client_id)
  }

  return axiosMutator<unknown>(
    {
      url: `/api/oauth/revoke`,
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      data: formUrlEncoded,
      signal,
    },
    options
  )
}

export const getOauthRevokeMutationKey = () => ['oauthRevoke'] as const

export const getOauthRevokeMutationOptions = <
  TError = ErrorType<OAuthErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof oauthRevoke>>,
    TError,
    OauthRevokeMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof oauthRevoke>>,
  TError,
  OauthRevokeMutationVariables,
  TContext
> => {
  const mutationKey = getOauthRevokeMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof oauthRevoke>>,
    OauthRevokeMutationVariables
  > = (props) => {
    const { data } = props ?? {}

    return oauthRevoke(data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type OauthRevokeMutationResult = NonNullable<Awaited<ReturnType<typeof oauthRevoke>>>
export type OauthRevokeMutationBody = BodyType<OauthRevokeBody>
export type OauthRevokeMutationError = ErrorType<OAuthErrorResponse>
export type OauthRevokeMutationVariables = { data: BodyType<OauthRevokeBody> }

/**
 * RFC 7009, form-encoded: token is the application's refresh token or access token. Answers 200 with no body whatever the token, so nothing tells whether it was valid. Only the access of an application is ended; a token of the site, the app or a device is left alone. token_type_hint is accepted and ignored. client_id, when sent, must be the application's.
 * @summary Revoke an application's access
 */
export const useOauthRevoke = <TError = ErrorType<OAuthErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof oauthRevoke>>,
      TError,
      OauthRevokeMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof oauthRevoke>>,
  TError,
  OauthRevokeMutationVariables,
  TContext
> => {
  return useMutation(getOauthRevokeMutationOptions(options), queryClient)
}
/**
 * The OAuth 2.0 token endpoint (RFC 6749 §3.2), form-encoded. grant_type=authorization_code takes code, client_id, redirect_uri (both as sent to /oauth/authorize) and code_verifier (PKCE); a code is good once, for five minutes. grant_type=refresh_token takes refresh_token and client_id; the refresh token rotates: keep the one of the answer. Access tokens last 15 minutes, the access ends 90 days after the application was authorized, whatever its use (a refresh token does not extend it): the user must then authorize it again. The user can revoke it earlier from their profile. The response always carries scope, the scopes the access holds. A refresh may send scope, included in what the access holds: else invalid_scope, with nothing rotated; reducing the scope is not supported, the token keeps the scopes of the access. resource (RFC 8707): optional, one value; the access token's aud is then [API, resource]; at the exchange it must be the one sent to /oauth/authorize, at the refresh the access's own; else invalid_target.
 * @summary Exchange an authorization code, or refresh an access token
 */
export const oauthToken = (
  oauthTokenBody: BodyType<OauthTokenBody>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  const formUrlEncoded = new URLSearchParams()
  if (oauthTokenBody.grant_type !== undefined) {
    formUrlEncoded.append(`grant_type`, oauthTokenBody.grant_type)
  }
  if (oauthTokenBody.code !== undefined) {
    formUrlEncoded.append(`code`, oauthTokenBody.code)
  }
  if (oauthTokenBody.client_id !== undefined) {
    formUrlEncoded.append(`client_id`, oauthTokenBody.client_id)
  }
  if (oauthTokenBody.redirect_uri !== undefined) {
    formUrlEncoded.append(`redirect_uri`, oauthTokenBody.redirect_uri)
  }
  if (oauthTokenBody.code_verifier !== undefined) {
    formUrlEncoded.append(`code_verifier`, oauthTokenBody.code_verifier)
  }
  if (oauthTokenBody.refresh_token !== undefined) {
    formUrlEncoded.append(`refresh_token`, oauthTokenBody.refresh_token)
  }
  if (oauthTokenBody.scope !== undefined) {
    formUrlEncoded.append(`scope`, oauthTokenBody.scope)
  }
  if (oauthTokenBody.resource !== undefined) {
    oauthTokenBody.resource.forEach((value) => formUrlEncoded.append(`resource`, value))
  }

  return axiosMutator<OAuthTokenResponse>(
    {
      url: `/api/oauth/token`,
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      data: formUrlEncoded,
      signal,
    },
    options
  )
}

export const getOauthTokenMutationKey = () => ['oauthToken'] as const

export const getOauthTokenMutationOptions = <
  TError = ErrorType<OAuthErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof oauthToken>>,
    TError,
    OauthTokenMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof oauthToken>>,
  TError,
  OauthTokenMutationVariables,
  TContext
> => {
  const mutationKey = getOauthTokenMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof oauthToken>>,
    OauthTokenMutationVariables
  > = (props) => {
    const { data } = props ?? {}

    return oauthToken(data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type OauthTokenMutationResult = NonNullable<Awaited<ReturnType<typeof oauthToken>>>
export type OauthTokenMutationBody = BodyType<OauthTokenBody>
export type OauthTokenMutationError = ErrorType<OAuthErrorResponse>
export type OauthTokenMutationVariables = { data: BodyType<OauthTokenBody> }

/**
 * The OAuth 2.0 token endpoint (RFC 6749 §3.2), form-encoded. grant_type=authorization_code takes code, client_id, redirect_uri (both as sent to /oauth/authorize) and code_verifier (PKCE); a code is good once, for five minutes. grant_type=refresh_token takes refresh_token and client_id; the refresh token rotates: keep the one of the answer. Access tokens last 15 minutes, the access ends 90 days after the application was authorized, whatever its use (a refresh token does not extend it): the user must then authorize it again. The user can revoke it earlier from their profile. The response always carries scope, the scopes the access holds. A refresh may send scope, included in what the access holds: else invalid_scope, with nothing rotated; reducing the scope is not supported, the token keeps the scopes of the access. resource (RFC 8707): optional, one value; the access token's aud is then [API, resource]; at the exchange it must be the one sent to /oauth/authorize, at the refresh the access's own; else invalid_target.
 * @summary Exchange an authorization code, or refresh an access token
 */
export const useOauthToken = <TError = ErrorType<OAuthErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof oauthToken>>,
      TError,
      OauthTokenMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof oauthToken>>,
  TError,
  OauthTokenMutationVariables,
  TContext
> => {
  return useMutation(getOauthTokenMutationOptions(options), queryClient)
}
/**
 * Same answer as the GET. The access token comes from the Authorization header only: an access_token form field (RFC 6750 §2.2) is not supported and the body is ignored.
 * @summary Identity of the signed-in user, by POST (OpenID Connect Core §5.3.1)
 */
export const oauthUserinfoPost = (
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<OidcUserInfoResponse>(
    { url: `/api/oauth/userinfo`, method: 'POST', signal },
    options
  )
}

export const getOauthUserinfoPostMutationKey = () => ['oauthUserinfoPost'] as const

export const getOauthUserinfoPostMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof oauthUserinfoPost>>,
    TError,
    void,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<Awaited<ReturnType<typeof oauthUserinfoPost>>, TError, void, TContext> => {
  const mutationKey = getOauthUserinfoPostMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<Awaited<ReturnType<typeof oauthUserinfoPost>>, void> = () => {
    return oauthUserinfoPost(requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type OauthUserinfoPostMutationResult = NonNullable<
  Awaited<ReturnType<typeof oauthUserinfoPost>>
>

export type OauthUserinfoPostMutationError = ErrorType<ErrorResponse>

/**
 * Same answer as the GET. The access token comes from the Authorization header only: an access_token form field (RFC 6750 §2.2) is not supported and the body is ignored.
 * @summary Identity of the signed-in user, by POST (OpenID Connect Core §5.3.1)
 */
export const useOauthUserinfoPost = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof oauthUserinfoPost>>,
      TError,
      void,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<Awaited<ReturnType<typeof oauthUserinfoPost>>, TError, void, TContext> => {
  return useMutation(getOauthUserinfoPostMutationOptions(options), queryClient)
}
/**
 * Takes the access token as a bearer, which needs the openid scope. Gives sub; with the profile scope name, picture, locale and zoneinfo; with the email scope email and email_verified. Never the platform role or any internal field.
 * @summary Identity of the signed-in user (OpenID Connect UserInfo)
 */
export const oauthUserinfo = (
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<OidcUserInfoResponse>(
    { url: `/api/oauth/userinfo`, method: 'GET', signal },
    options
  )
}

export const getOauthUserinfoQueryKey = () => {
  const queryKey = [`/api/oauth/userinfo`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof oauthUserinfo>>,
    ErrorType<ErrorResponse>
  >
}

export const getOauthUserinfoQueryOptions = <
  TData = Awaited<ReturnType<typeof oauthUserinfo>>,
  TError = ErrorType<ErrorResponse>,
>(options?: {
  query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof oauthUserinfo>>, TError, TData>>
  request?: SecondParameter<typeof axiosMutator>
}) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getOauthUserinfoQueryKey()

  const queryFn: QueryFunction<Awaited<ReturnType<typeof oauthUserinfo>>> = ({ signal }) =>
    oauthUserinfo(requestOptions, signal)

  return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
    Awaited<ReturnType<typeof oauthUserinfo>>,
    TError,
    TData
  > & { queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthUserinfo>>, TError> }
}

export type OauthUserinfoQueryResult = NonNullable<Awaited<ReturnType<typeof oauthUserinfo>>>
export type OauthUserinfoQueryError = ErrorType<ErrorResponse>

/**
 * Takes the access token as a bearer, which needs the openid scope. Gives sub; with the profile scope name, picture, locale and zoneinfo; with the email scope email and email_verified. Never the platform role or any internal field.
 * @summary Identity of the signed-in user (OpenID Connect UserInfo)
 */
export function useOauthUserinfo<
  TData = Awaited<ReturnType<typeof oauthUserinfo>>,
  TError = ErrorType<ErrorResponse>,
>(
  options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof oauthUserinfo>>, TError, TData>> &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof oauthUserinfo>>,
          TError,
          Awaited<ReturnType<typeof oauthUserinfo>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthUserinfo>>, TError>
}
/**
 * Takes the access token as a bearer, which needs the openid scope. Gives sub; with the profile scope name, picture, locale and zoneinfo; with the email scope email and email_verified. Never the platform role or any internal field.
 * @summary Identity of the signed-in user (OpenID Connect UserInfo)
 */
export function useOauthUserinfo<
  TData = Awaited<ReturnType<typeof oauthUserinfo>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof oauthUserinfo>>, TError, TData>> &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof oauthUserinfo>>,
          TError,
          Awaited<ReturnType<typeof oauthUserinfo>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthUserinfo>>, TError>
}
/**
 * Takes the access token as a bearer, which needs the openid scope. Gives sub; with the profile scope name, picture, locale and zoneinfo; with the email scope email and email_verified. Never the platform role or any internal field.
 * @summary Identity of the signed-in user (OpenID Connect UserInfo)
 */
export function useOauthUserinfo<
  TData = Awaited<ReturnType<typeof oauthUserinfo>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof oauthUserinfo>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthUserinfo>>, TError>
}
/**
 * Takes the access token as a bearer, which needs the openid scope. Gives sub; with the profile scope name, picture, locale and zoneinfo; with the email scope email and email_verified. Never the platform role or any internal field.
 * @summary Identity of the signed-in user (OpenID Connect UserInfo)
 */
export function useOauthUserinfo<
  TData = Awaited<ReturnType<typeof oauthUserinfo>>,
  TError = ErrorType<ErrorResponse>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof oauthUserinfo>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthUserinfo>>, TError>
} {
  const queryOptions = getOauthUserinfoQueryOptions(options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof oauthUserinfo>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * Takes the access token as a bearer, which needs the openid scope. Gives sub; with the profile scope name, picture, locale and zoneinfo; with the email scope email and email_verified. Never the platform role or any internal field.
 * @summary Identity of the signed-in user (OpenID Connect UserInfo)
 */
export const prefetchOauthUserinfoQuery = async <
  TData = Awaited<ReturnType<typeof oauthUserinfo>>,
  TError = ErrorType<ErrorResponse>,
>(
  queryClient: QueryClient,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof oauthUserinfo>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getOauthUserinfoQueryOptions(options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}
