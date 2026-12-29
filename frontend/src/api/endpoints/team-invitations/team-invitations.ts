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
  CreateInvitationRequest,
  CreateInviteLinkRequest,
  ErrorResponse,
  ListInvitationsParams,
  TeamInvitationDto,
  TeamInvitationListResponse,
  TeamInviteLinkDto,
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
 * Administrators only. This is where a mistyped address shows up: since the creation call cannot tell the admin that an address is unknown, the pending list is what makes a typo visible and revocable.
 * @summary List a team's invitations
 * @param teamSlug Team URL slug
 */
export const listInvitations = (
  teamSlug: string,
  params?: ListInvitationsParams,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<TeamInvitationListResponse>(
    { url: `/api/teams/${teamSlug}/invitations`, method: 'GET', params, signal },
    options
  )
}

export const getListInvitationsQueryKey = (teamSlug: string, params?: ListInvitationsParams) => {
  const queryKey = [`/api/teams/${teamSlug}/invitations`, ...(params ? [params] : [])] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof listInvitations>>,
    ErrorType<ErrorResponse>
  >
}

export const getListInvitationsQueryOptions = <
  TData = Awaited<ReturnType<typeof listInvitations>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  params?: ListInvitationsParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listInvitations>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getListInvitationsQueryKey(teamSlug, params)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof listInvitations>>> = ({ signal }) =>
    listInvitations(teamSlug, params, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled: teamSlug !== null && teamSlug !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof listInvitations>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listInvitations>>, TError>
  }
}

export type ListInvitationsQueryResult = NonNullable<Awaited<ReturnType<typeof listInvitations>>>
export type ListInvitationsQueryError = ErrorType<ErrorResponse>

/**
 * Administrators only. This is where a mistyped address shows up: since the creation call cannot tell the admin that an address is unknown, the pending list is what makes a typo visible and revocable.
 * @summary List a team's invitations
 * @param teamSlug Team URL slug
 */
export function useListInvitations<
  TData = Awaited<ReturnType<typeof listInvitations>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  params: undefined | ListInvitationsParams,
  options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof listInvitations>>, TError, TData>> &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof listInvitations>>,
          TError,
          Awaited<ReturnType<typeof listInvitations>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listInvitations>>, TError>
}
/**
 * Administrators only. This is where a mistyped address shows up: since the creation call cannot tell the admin that an address is unknown, the pending list is what makes a typo visible and revocable.
 * @summary List a team's invitations
 * @param teamSlug Team URL slug
 */
export function useListInvitations<
  TData = Awaited<ReturnType<typeof listInvitations>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  params?: ListInvitationsParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listInvitations>>, TError, TData>> &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof listInvitations>>,
          TError,
          Awaited<ReturnType<typeof listInvitations>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listInvitations>>, TError>
}
/**
 * Administrators only. This is where a mistyped address shows up: since the creation call cannot tell the admin that an address is unknown, the pending list is what makes a typo visible and revocable.
 * @summary List a team's invitations
 * @param teamSlug Team URL slug
 */
export function useListInvitations<
  TData = Awaited<ReturnType<typeof listInvitations>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  params?: ListInvitationsParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listInvitations>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listInvitations>>, TError>
}
/**
 * Administrators only. This is where a mistyped address shows up: since the creation call cannot tell the admin that an address is unknown, the pending list is what makes a typo visible and revocable.
 * @summary List a team's invitations
 * @param teamSlug Team URL slug
 */
export function useListInvitations<
  TData = Awaited<ReturnType<typeof listInvitations>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  params?: ListInvitationsParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listInvitations>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listInvitations>>, TError>
} {
  const queryOptions = getListInvitationsQueryOptions(teamSlug, params, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listInvitations>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * Administrators only. This is where a mistyped address shows up: since the creation call cannot tell the admin that an address is unknown, the pending list is what makes a typo visible and revocable.
 * @summary List a team's invitations
 * @param teamSlug Team URL slug
 */
export const prefetchListInvitationsQuery = async <
  TData = Awaited<ReturnType<typeof listInvitations>>,
  TError = ErrorType<ErrorResponse>,
>(
  queryClient: QueryClient,
  teamSlug: string,
  params?: ListInvitationsParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listInvitations>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getListInvitationsQueryOptions(teamSlug, params, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * Sends an invitation to join the team. The response is the same whether or not an account already exists for the address — only the wording of the e-mail differs — because answering differently would give anyone who administers a team an account-existence probe for the whole domain. Re-inviting the same address is not an error: the previous pending invitation is revoked and a fresh one issued, which is how 'resend' works. Nobody becomes a member until they accept.
 * @summary Invite an e-mail address
 * @param teamSlug Team URL slug
 */
export const invite = (
  teamSlug: string,
  createInvitationRequest: BodyType<CreateInvitationRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<TeamInvitationDto>(
    {
      url: `/api/teams/${teamSlug}/invitations`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: createInvitationRequest,
      signal,
    },
    options
  )
}

export const getInviteMutationKey = () => ['invite'] as const

export const getInviteMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof invite>>,
    TError,
    InviteMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof invite>>,
  TError,
  InviteMutationVariables,
  TContext
> => {
  const mutationKey = getInviteMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof invite>>,
    InviteMutationVariables
  > = (props) => {
    const { teamSlug, data } = props ?? {}

    return invite(teamSlug, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type InviteMutationResult = NonNullable<Awaited<ReturnType<typeof invite>>>
export type InviteMutationBody = BodyType<CreateInvitationRequest>
export type InviteMutationError = ErrorType<ErrorResponse>
export type InviteMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  data: BodyType<CreateInvitationRequest>
}

/**
 * Sends an invitation to join the team. The response is the same whether or not an account already exists for the address — only the wording of the e-mail differs — because answering differently would give anyone who administers a team an account-existence probe for the whole domain. Re-inviting the same address is not an error: the previous pending invitation is revoked and a fresh one issued, which is how 'resend' works. Nobody becomes a member until they accept.
 * @summary Invite an e-mail address
 */
export const useInvite = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof invite>>,
      TError,
      InviteMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof invite>>,
  TError,
  InviteMutationVariables,
  TContext
> => {
  return useMutation(getInviteMutationOptions(options), queryClient)
}
/**
 * Withdraws a pending invitation. This is also the recourse when an invitation should no longer stand — the inviter having left the team, say — since acceptance does not re-check who sent it.
 * @summary Revoke an invitation
 * @param teamSlug Team URL slug
 * @param invitationId Invitation ID (TSID)
 */
export const revoke = (
  teamSlug: string,
  invitationId: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<void>(
    { url: `/api/teams/${teamSlug}/invitations/${invitationId}`, method: 'DELETE', signal },
    options
  )
}

export const getRevokeMutationKey = () => ['revoke'] as const

export const getRevokeMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof revoke>>,
    TError,
    RevokeMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof revoke>>,
  TError,
  RevokeMutationVariables,
  TContext
> => {
  const mutationKey = getRevokeMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof revoke>>,
    RevokeMutationVariables
  > = (props) => {
    const { teamSlug, invitationId } = props ?? {}

    return revoke(teamSlug, invitationId, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type RevokeMutationResult = NonNullable<Awaited<ReturnType<typeof revoke>>>

export type RevokeMutationError = ErrorType<ErrorResponse>
export type RevokeMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  /** Invitation ID (TSID) */
  invitationId: string
}

/**
 * Withdraws a pending invitation. This is also the recourse when an invitation should no longer stand — the inviter having left the team, say — since acceptance does not re-check who sent it.
 * @summary Revoke an invitation
 */
export const useRevoke = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof revoke>>,
      TError,
      RevokeMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof revoke>>,
  TError,
  RevokeMutationVariables,
  TContext
> => {
  return useMutation(getRevokeMutationOptions(options), queryClient)
}
/**
 * Nobody can join with it any more. Members stay. Nothing to revoke is fine.
 * @summary Revoke the team's invitation link
 * @param teamSlug Team URL slug
 */
export const revokeInviteLink = (
  teamSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<void>(
    { url: `/api/teams/${teamSlug}/invite-link`, method: 'DELETE', signal },
    options
  )
}

export const getRevokeInviteLinkMutationKey = () => ['revokeInviteLink'] as const

export const getRevokeInviteLinkMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof revokeInviteLink>>,
    TError,
    RevokeInviteLinkMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof revokeInviteLink>>,
  TError,
  RevokeInviteLinkMutationVariables,
  TContext
> => {
  const mutationKey = getRevokeInviteLinkMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof revokeInviteLink>>,
    RevokeInviteLinkMutationVariables
  > = (props) => {
    const { teamSlug } = props ?? {}

    return revokeInviteLink(teamSlug, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type RevokeInviteLinkMutationResult = NonNullable<
  Awaited<ReturnType<typeof revokeInviteLink>>
>

export type RevokeInviteLinkMutationError = ErrorType<ErrorResponse>
export type RevokeInviteLinkMutationVariables = {
  /** Team URL slug */
  teamSlug: string
}

/**
 * Nobody can join with it any more. Members stay. Nothing to revoke is fine.
 * @summary Revoke the team's invitation link
 */
export const useRevokeInviteLink = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof revokeInviteLink>>,
      TError,
      RevokeInviteLinkMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof revokeInviteLink>>,
  TError,
  RevokeInviteLinkMutationVariables,
  TContext
> => {
  return useMutation(getRevokeInviteLinkMutationOptions(options), queryClient)
}
/**
 * Administrators only. A team without a usable link answers active=false.
 * @summary Read the team's invitation link
 * @param teamSlug Team URL slug
 */
export const getInviteLink = (
  teamSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<TeamInviteLinkDto>(
    { url: `/api/teams/${teamSlug}/invite-link`, method: 'GET', signal },
    options
  )
}

export const getGetInviteLinkQueryKey = (teamSlug: string) => {
  const queryKey = [`/api/teams/${teamSlug}/invite-link`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof getInviteLink>>,
    ErrorType<ErrorResponse>
  >
}

export const getGetInviteLinkQueryOptions = <
  TData = Awaited<ReturnType<typeof getInviteLink>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getInviteLink>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getGetInviteLinkQueryKey(teamSlug)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof getInviteLink>>> = ({ signal }) =>
    getInviteLink(teamSlug, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled: teamSlug !== null && teamSlug !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof getInviteLink>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getInviteLink>>, TError>
  }
}

export type GetInviteLinkQueryResult = NonNullable<Awaited<ReturnType<typeof getInviteLink>>>
export type GetInviteLinkQueryError = ErrorType<ErrorResponse>

/**
 * Administrators only. A team without a usable link answers active=false.
 * @summary Read the team's invitation link
 * @param teamSlug Team URL slug
 */
export function useGetInviteLink<
  TData = Awaited<ReturnType<typeof getInviteLink>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getInviteLink>>, TError, TData>> &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof getInviteLink>>,
          TError,
          Awaited<ReturnType<typeof getInviteLink>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getInviteLink>>, TError>
}
/**
 * Administrators only. A team without a usable link answers active=false.
 * @summary Read the team's invitation link
 * @param teamSlug Team URL slug
 */
export function useGetInviteLink<
  TData = Awaited<ReturnType<typeof getInviteLink>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getInviteLink>>, TError, TData>> &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof getInviteLink>>,
          TError,
          Awaited<ReturnType<typeof getInviteLink>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getInviteLink>>, TError>
}
/**
 * Administrators only. A team without a usable link answers active=false.
 * @summary Read the team's invitation link
 * @param teamSlug Team URL slug
 */
export function useGetInviteLink<
  TData = Awaited<ReturnType<typeof getInviteLink>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getInviteLink>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getInviteLink>>, TError>
}
/**
 * Administrators only. A team without a usable link answers active=false.
 * @summary Read the team's invitation link
 * @param teamSlug Team URL slug
 */
export function useGetInviteLink<
  TData = Awaited<ReturnType<typeof getInviteLink>>,
  TError = ErrorType<ErrorResponse>,
>(
  teamSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getInviteLink>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getInviteLink>>, TError>
} {
  const queryOptions = getGetInviteLinkQueryOptions(teamSlug, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getInviteLink>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * Administrators only. A team without a usable link answers active=false.
 * @summary Read the team's invitation link
 * @param teamSlug Team URL slug
 */
export const prefetchGetInviteLinkQuery = async <
  TData = Awaited<ReturnType<typeof getInviteLink>>,
  TError = ErrorType<ErrorResponse>,
>(
  queryClient: QueryClient,
  teamSlug: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getInviteLink>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getGetInviteLinkQueryOptions(teamSlug, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * Anyone who holds the link can join the team with the Member role until it expires, within the team's member cap. A team has one link: creating another makes the previous one stop working at once. No e-mail is sent.
 * @summary Create the team's invitation link
 * @param teamSlug Team URL slug
 */
export const createInviteLink = (
  teamSlug: string,
  createInviteLinkRequest: BodyType<CreateInviteLinkRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<TeamInviteLinkDto>(
    {
      url: `/api/teams/${teamSlug}/invite-link`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: createInviteLinkRequest,
      signal,
    },
    options
  )
}

export const getCreateInviteLinkMutationKey = () => ['createInviteLink'] as const

export const getCreateInviteLinkMutationOptions = <
  TError = ErrorType<ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof createInviteLink>>,
    TError,
    CreateInviteLinkMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof createInviteLink>>,
  TError,
  CreateInviteLinkMutationVariables,
  TContext
> => {
  const mutationKey = getCreateInviteLinkMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof createInviteLink>>,
    CreateInviteLinkMutationVariables
  > = (props) => {
    const { teamSlug, data } = props ?? {}

    return createInviteLink(teamSlug, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type CreateInviteLinkMutationResult = NonNullable<
  Awaited<ReturnType<typeof createInviteLink>>
>
export type CreateInviteLinkMutationBody = BodyType<CreateInviteLinkRequest>
export type CreateInviteLinkMutationError = ErrorType<ErrorResponse>
export type CreateInviteLinkMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  data: BodyType<CreateInviteLinkRequest>
}

/**
 * Anyone who holds the link can join the team with the Member role until it expires, within the team's member cap. A team has one link: creating another makes the previous one stop working at once. No e-mail is sent.
 * @summary Create the team's invitation link
 */
export const useCreateInviteLink = <TError = ErrorType<ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof createInviteLink>>,
      TError,
      CreateInviteLinkMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof createInviteLink>>,
  TError,
  CreateInviteLinkMutationVariables,
  TContext
> => {
  return useMutation(getCreateInviteLinkMutationOptions(options), queryClient)
}
