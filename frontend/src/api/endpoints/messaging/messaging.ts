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
  ConversationDto,
  ConversationListResponse,
  ConversationNotificationsRequest,
  ConversationReadRequest,
  ConversationStateRequest,
  ErrorResponse,
  ListMessagesParams,
  MessageDto,
  MessageEditRequest,
  MessageRequest,
  MessagesResponse,
  RideConversationRequest,
  RideConversationsDto,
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
 * With how many people read it
 * @summary A conversation
 * @param conversationId Conversation ID (TSID)
 */
export const getConversation = (
  conversationId: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<ConversationDto>(
    { url: `/api/conversations/${conversationId}`, method: 'GET', signal },
    options
  )
}

export const getGetConversationQueryKey = (conversationId: string) => {
  const queryKey = [`/api/conversations/${conversationId}`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof getConversation>>,
    ErrorType<void | ErrorResponse>
  >
}

export const getGetConversationQueryOptions = <
  TData = Awaited<ReturnType<typeof getConversation>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  conversationId: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getConversation>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getGetConversationQueryKey(conversationId)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof getConversation>>> = ({ signal }) =>
    getConversation(conversationId, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled: conversationId !== null && conversationId !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof getConversation>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getConversation>>, TError>
  }
}

export type GetConversationQueryResult = NonNullable<Awaited<ReturnType<typeof getConversation>>>
export type GetConversationQueryError = ErrorType<void | ErrorResponse>

/**
 * With how many people read it
 * @summary A conversation
 * @param conversationId Conversation ID (TSID)
 */
export function useGetConversation<
  TData = Awaited<ReturnType<typeof getConversation>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  conversationId: string,
  options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getConversation>>, TError, TData>> &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof getConversation>>,
          TError,
          Awaited<ReturnType<typeof getConversation>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getConversation>>, TError>
}
/**
 * With how many people read it
 * @summary A conversation
 * @param conversationId Conversation ID (TSID)
 */
export function useGetConversation<
  TData = Awaited<ReturnType<typeof getConversation>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  conversationId: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getConversation>>, TError, TData>> &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof getConversation>>,
          TError,
          Awaited<ReturnType<typeof getConversation>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getConversation>>, TError>
}
/**
 * With how many people read it
 * @summary A conversation
 * @param conversationId Conversation ID (TSID)
 */
export function useGetConversation<
  TData = Awaited<ReturnType<typeof getConversation>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  conversationId: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getConversation>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getConversation>>, TError>
}
/**
 * With how many people read it
 * @summary A conversation
 * @param conversationId Conversation ID (TSID)
 */
export function useGetConversation<
  TData = Awaited<ReturnType<typeof getConversation>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  conversationId: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getConversation>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getConversation>>, TError>
} {
  const queryOptions = getGetConversationQueryOptions(conversationId, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getConversation>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * With how many people read it
 * @summary A conversation
 * @param conversationId Conversation ID (TSID)
 */
export const prefetchGetConversationQuery = async <
  TData = Awaited<ReturnType<typeof getConversation>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  queryClient: QueryClient,
  conversationId: string,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getConversation>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getGetConversationQueryOptions(conversationId, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * Idempotent by clientId
 * @summary Send a message
 * @param conversationId Conversation ID (TSID)
 */
export const sendMessage = (
  conversationId: string,
  messageRequest: BodyType<MessageRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<MessageDto>(
    {
      url: `/api/conversations/${conversationId}/messages`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: messageRequest,
      signal,
    },
    options
  )
}

export const getSendMessageMutationKey = () => ['sendMessage'] as const

export const getSendMessageMutationOptions = <
  TError = ErrorType<ErrorResponse | void>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof sendMessage>>,
    TError,
    SendMessageMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof sendMessage>>,
  TError,
  SendMessageMutationVariables,
  TContext
> => {
  const mutationKey = getSendMessageMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof sendMessage>>,
    SendMessageMutationVariables
  > = (props) => {
    const { conversationId, data } = props ?? {}

    return sendMessage(conversationId, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type SendMessageMutationResult = NonNullable<Awaited<ReturnType<typeof sendMessage>>>
export type SendMessageMutationBody = BodyType<MessageRequest>
export type SendMessageMutationError = ErrorType<ErrorResponse | void>
export type SendMessageMutationVariables = {
  /** Conversation ID (TSID) */
  conversationId: string
  data: BodyType<MessageRequest>
}

/**
 * Idempotent by clientId
 * @summary Send a message
 */
export const useSendMessage = <TError = ErrorType<ErrorResponse | void>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof sendMessage>>,
      TError,
      SendMessageMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof sendMessage>>,
  TError,
  SendMessageMutationVariables,
  TContext
> => {
  return useMutation(getSendMessageMutationOptions(options), queryClient)
}
/**
 * Without a parameter, the last page; with beforeSeq, the page before that place; with sinceRev, everything that changed since: messages, corrections, deletions. Applying the same answer twice changes nothing
 * @summary Messages of a conversation
 * @param conversationId Conversation ID (TSID)
 */
export const listMessages = (
  conversationId: string,
  params?: ListMessagesParams,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<MessagesResponse>(
    { url: `/api/conversations/${conversationId}/messages`, method: 'GET', params, signal },
    options
  )
}

export const getListMessagesQueryKey = (conversationId: string, params?: ListMessagesParams) => {
  const queryKey = [
    `/api/conversations/${conversationId}/messages`,
    ...(params ? [params] : []),
  ] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof listMessages>>,
    ErrorType<void | ErrorResponse>
  >
}

export const getListMessagesQueryOptions = <
  TData = Awaited<ReturnType<typeof listMessages>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  conversationId: string,
  params?: ListMessagesParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listMessages>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getListMessagesQueryKey(conversationId, params)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof listMessages>>> = ({ signal }) =>
    listMessages(conversationId, params, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled: conversationId !== null && conversationId !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof listMessages>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMessages>>, TError>
  }
}

export type ListMessagesQueryResult = NonNullable<Awaited<ReturnType<typeof listMessages>>>
export type ListMessagesQueryError = ErrorType<void | ErrorResponse>

/**
 * Without a parameter, the last page; with beforeSeq, the page before that place; with sinceRev, everything that changed since: messages, corrections, deletions. Applying the same answer twice changes nothing
 * @summary Messages of a conversation
 * @param conversationId Conversation ID (TSID)
 */
export function useListMessages<
  TData = Awaited<ReturnType<typeof listMessages>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  conversationId: string,
  params: undefined | ListMessagesParams,
  options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof listMessages>>, TError, TData>> &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof listMessages>>,
          TError,
          Awaited<ReturnType<typeof listMessages>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMessages>>, TError>
}
/**
 * Without a parameter, the last page; with beforeSeq, the page before that place; with sinceRev, everything that changed since: messages, corrections, deletions. Applying the same answer twice changes nothing
 * @summary Messages of a conversation
 * @param conversationId Conversation ID (TSID)
 */
export function useListMessages<
  TData = Awaited<ReturnType<typeof listMessages>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  conversationId: string,
  params?: ListMessagesParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listMessages>>, TError, TData>> &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof listMessages>>,
          TError,
          Awaited<ReturnType<typeof listMessages>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMessages>>, TError>
}
/**
 * Without a parameter, the last page; with beforeSeq, the page before that place; with sinceRev, everything that changed since: messages, corrections, deletions. Applying the same answer twice changes nothing
 * @summary Messages of a conversation
 * @param conversationId Conversation ID (TSID)
 */
export function useListMessages<
  TData = Awaited<ReturnType<typeof listMessages>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  conversationId: string,
  params?: ListMessagesParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listMessages>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMessages>>, TError>
}
/**
 * Without a parameter, the last page; with beforeSeq, the page before that place; with sinceRev, everything that changed since: messages, corrections, deletions. Applying the same answer twice changes nothing
 * @summary Messages of a conversation
 * @param conversationId Conversation ID (TSID)
 */
export function useListMessages<
  TData = Awaited<ReturnType<typeof listMessages>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  conversationId: string,
  params?: ListMessagesParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listMessages>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMessages>>, TError>
} {
  const queryOptions = getListMessagesQueryOptions(conversationId, params, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMessages>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * Without a parameter, the last page; with beforeSeq, the page before that place; with sinceRev, everything that changed since: messages, corrections, deletions. Applying the same answer twice changes nothing
 * @summary Messages of a conversation
 * @param conversationId Conversation ID (TSID)
 */
export const prefetchListMessagesQuery = async <
  TData = Awaited<ReturnType<typeof listMessages>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  queryClient: QueryClient,
  conversationId: string,
  params?: ListMessagesParams,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listMessages>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getListMessagesQueryOptions(conversationId, params, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * Within 15 minutes
 * @summary Correct one's own message
 * @param conversationId Conversation ID (TSID)
 * @param messageId Message ID (TSID)
 */
export const editMessage = (
  conversationId: string,
  messageId: string,
  messageEditRequest: BodyType<MessageEditRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<MessageDto>(
    {
      url: `/api/conversations/${conversationId}/messages/${messageId}`,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      data: messageEditRequest,
      signal,
    },
    options
  )
}

export const getEditMessageMutationKey = () => ['editMessage'] as const

export const getEditMessageMutationOptions = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof editMessage>>,
    TError,
    EditMessageMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof editMessage>>,
  TError,
  EditMessageMutationVariables,
  TContext
> => {
  const mutationKey = getEditMessageMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof editMessage>>,
    EditMessageMutationVariables
  > = (props) => {
    const { conversationId, messageId, data } = props ?? {}

    return editMessage(conversationId, messageId, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type EditMessageMutationResult = NonNullable<Awaited<ReturnType<typeof editMessage>>>
export type EditMessageMutationBody = BodyType<MessageEditRequest>
export type EditMessageMutationError = ErrorType<void | ErrorResponse>
export type EditMessageMutationVariables = {
  /** Conversation ID (TSID) */
  conversationId: string
  /** Message ID (TSID) */
  messageId: string
  data: BodyType<MessageEditRequest>
}

/**
 * Within 15 minutes
 * @summary Correct one's own message
 */
export const useEditMessage = <TError = ErrorType<void | ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof editMessage>>,
      TError,
      EditMessageMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof editMessage>>,
  TError,
  EditMessageMutationVariables,
  TContext
> => {
  return useMutation(getEditMessageMutationOptions(options), queryClient)
}
/**
 * One's own, or anyone's for an organizer. The text is erased, its place stays
 * @summary Delete a message
 * @param conversationId Conversation ID (TSID)
 * @param messageId Message ID (TSID)
 */
export const deleteMessage = (
  conversationId: string,
  messageId: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<void>(
    { url: `/api/conversations/${conversationId}/messages/${messageId}`, method: 'DELETE', signal },
    options
  )
}

export const getDeleteMessageMutationKey = () => ['deleteMessage'] as const

export const getDeleteMessageMutationOptions = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof deleteMessage>>,
    TError,
    DeleteMessageMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof deleteMessage>>,
  TError,
  DeleteMessageMutationVariables,
  TContext
> => {
  const mutationKey = getDeleteMessageMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof deleteMessage>>,
    DeleteMessageMutationVariables
  > = (props) => {
    const { conversationId, messageId } = props ?? {}

    return deleteMessage(conversationId, messageId, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type DeleteMessageMutationResult = NonNullable<Awaited<ReturnType<typeof deleteMessage>>>

export type DeleteMessageMutationError = ErrorType<void | ErrorResponse>
export type DeleteMessageMutationVariables = {
  /** Conversation ID (TSID) */
  conversationId: string
  /** Message ID (TSID) */
  messageId: string
}

/**
 * One's own, or anyone's for an organizer. The text is erased, its place stays
 * @summary Delete a message
 */
export const useDeleteMessage = <TError = ErrorType<void | ErrorResponse>, TContext = unknown>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof deleteMessage>>,
      TError,
      DeleteMessageMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof deleteMessage>>,
  TError,
  DeleteMessageMutationVariables,
  TContext
> => {
  return useMutation(getDeleteMessageMutationOptions(options), queryClient)
}
/**
 * For the caller only
 * @summary Choose what is pushed of a conversation
 * @param conversationId Conversation ID (TSID)
 */
export const setConversationNotifications = (
  conversationId: string,
  conversationNotificationsRequest: BodyType<ConversationNotificationsRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<ConversationDto>(
    {
      url: `/api/conversations/${conversationId}/notifications`,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      data: conversationNotificationsRequest,
      signal,
    },
    options
  )
}

export const getSetConversationNotificationsMutationKey = () =>
  ['setConversationNotifications'] as const

export const getSetConversationNotificationsMutationOptions = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof setConversationNotifications>>,
    TError,
    SetConversationNotificationsMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof setConversationNotifications>>,
  TError,
  SetConversationNotificationsMutationVariables,
  TContext
> => {
  const mutationKey = getSetConversationNotificationsMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof setConversationNotifications>>,
    SetConversationNotificationsMutationVariables
  > = (props) => {
    const { conversationId, data } = props ?? {}

    return setConversationNotifications(conversationId, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type SetConversationNotificationsMutationResult = NonNullable<
  Awaited<ReturnType<typeof setConversationNotifications>>
>
export type SetConversationNotificationsMutationBody = BodyType<ConversationNotificationsRequest>
export type SetConversationNotificationsMutationError = ErrorType<void | ErrorResponse>
export type SetConversationNotificationsMutationVariables = {
  /** Conversation ID (TSID) */
  conversationId: string
  data: BodyType<ConversationNotificationsRequest>
}

/**
 * For the caller only
 * @summary Choose what is pushed of a conversation
 */
export const useSetConversationNotifications = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof setConversationNotifications>>,
      TError,
      SetConversationNotificationsMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof setConversationNotifications>>,
  TError,
  SetConversationNotificationsMutationVariables,
  TContext
> => {
  return useMutation(getSetConversationNotificationsMutationOptions(options), queryClient)
}
/**
 * Up to a place; never goes back
 * @summary Mark a conversation as read
 * @param conversationId Conversation ID (TSID)
 */
export const markConversationRead = (
  conversationId: string,
  conversationReadRequest: BodyType<ConversationReadRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<void>(
    {
      url: `/api/conversations/${conversationId}/read`,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      data: conversationReadRequest,
      signal,
    },
    options
  )
}

export const getMarkConversationReadMutationKey = () => ['markConversationRead'] as const

export const getMarkConversationReadMutationOptions = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof markConversationRead>>,
    TError,
    MarkConversationReadMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof markConversationRead>>,
  TError,
  MarkConversationReadMutationVariables,
  TContext
> => {
  const mutationKey = getMarkConversationReadMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof markConversationRead>>,
    MarkConversationReadMutationVariables
  > = (props) => {
    const { conversationId, data } = props ?? {}

    return markConversationRead(conversationId, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type MarkConversationReadMutationResult = NonNullable<
  Awaited<ReturnType<typeof markConversationRead>>
>
export type MarkConversationReadMutationBody = BodyType<ConversationReadRequest>
export type MarkConversationReadMutationError = ErrorType<void | ErrorResponse>
export type MarkConversationReadMutationVariables = {
  /** Conversation ID (TSID) */
  conversationId: string
  data: BodyType<ConversationReadRequest>
}

/**
 * Up to a place; never goes back
 * @summary Mark a conversation as read
 */
export const useMarkConversationRead = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof markConversationRead>>,
      TError,
      MarkConversationReadMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof markConversationRead>>,
  TError,
  MarkConversationReadMutationVariables,
  TContext
> => {
  return useMutation(getMarkConversationReadMutationOptions(options), queryClient)
}
/**
 * Organizers of the team only. Closed, it is still read
 * @summary Close or reopen a conversation
 * @param conversationId Conversation ID (TSID)
 */
export const setConversationState = (
  conversationId: string,
  conversationStateRequest: BodyType<ConversationStateRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<ConversationDto>(
    {
      url: `/api/conversations/${conversationId}/state`,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      data: conversationStateRequest,
      signal,
    },
    options
  )
}

export const getSetConversationStateMutationKey = () => ['setConversationState'] as const

export const getSetConversationStateMutationOptions = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof setConversationState>>,
    TError,
    SetConversationStateMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof setConversationState>>,
  TError,
  SetConversationStateMutationVariables,
  TContext
> => {
  const mutationKey = getSetConversationStateMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof setConversationState>>,
    SetConversationStateMutationVariables
  > = (props) => {
    const { conversationId, data } = props ?? {}

    return setConversationState(conversationId, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type SetConversationStateMutationResult = NonNullable<
  Awaited<ReturnType<typeof setConversationState>>
>
export type SetConversationStateMutationBody = BodyType<ConversationStateRequest>
export type SetConversationStateMutationError = ErrorType<void | ErrorResponse>
export type SetConversationStateMutationVariables = {
  /** Conversation ID (TSID) */
  conversationId: string
  data: BodyType<ConversationStateRequest>
}

/**
 * Organizers of the team only. Closed, it is still read
 * @summary Close or reopen a conversation
 */
export const useSetConversationState = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof setConversationState>>,
      TError,
      SetConversationStateMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof setConversationState>>,
  TError,
  SetConversationStateMutationVariables,
  TContext
> => {
  return useMutation(getSetConversationStateMutationOptions(options), queryClient)
}
/**
 * Those with a message, on rides to come or over for less than 15 days, or written in since. Read it when the app opens and whenever a message event names a conversation that is not in it
 * @summary The conversations of the caller
 */
export const listMyConversations = (
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<ConversationListResponse>(
    { url: `/api/me/conversations`, method: 'GET', signal },
    options
  )
}

export const getListMyConversationsQueryKey = () => {
  const queryKey = [`/api/me/conversations`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof listMyConversations>>,
    ErrorType<void>
  >
}

export const getListMyConversationsQueryOptions = <
  TData = Awaited<ReturnType<typeof listMyConversations>>,
  TError = ErrorType<void>,
>(options?: {
  query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listMyConversations>>, TError, TData>>
  request?: SecondParameter<typeof axiosMutator>
}) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getListMyConversationsQueryKey()

  const queryFn: QueryFunction<Awaited<ReturnType<typeof listMyConversations>>> = ({ signal }) =>
    listMyConversations(requestOptions, signal)

  return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
    Awaited<ReturnType<typeof listMyConversations>>,
    TError,
    TData
  > & { queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyConversations>>, TError> }
}

export type ListMyConversationsQueryResult = NonNullable<
  Awaited<ReturnType<typeof listMyConversations>>
>
export type ListMyConversationsQueryError = ErrorType<void>

/**
 * Those with a message, on rides to come or over for less than 15 days, or written in since. Read it when the app opens and whenever a message event names a conversation that is not in it
 * @summary The conversations of the caller
 */
export function useListMyConversations<
  TData = Awaited<ReturnType<typeof listMyConversations>>,
  TError = ErrorType<void>,
>(
  options: {
    query: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listMyConversations>>, TError, TData>
    > &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof listMyConversations>>,
          TError,
          Awaited<ReturnType<typeof listMyConversations>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyConversations>>, TError>
}
/**
 * Those with a message, on rides to come or over for less than 15 days, or written in since. Read it when the app opens and whenever a message event names a conversation that is not in it
 * @summary The conversations of the caller
 */
export function useListMyConversations<
  TData = Awaited<ReturnType<typeof listMyConversations>>,
  TError = ErrorType<void>,
>(
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof listMyConversations>>, TError, TData>
    > &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof listMyConversations>>,
          TError,
          Awaited<ReturnType<typeof listMyConversations>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyConversations>>, TError>
}
/**
 * Those with a message, on rides to come or over for less than 15 days, or written in since. Read it when the app opens and whenever a message event names a conversation that is not in it
 * @summary The conversations of the caller
 */
export function useListMyConversations<
  TData = Awaited<ReturnType<typeof listMyConversations>>,
  TError = ErrorType<void>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listMyConversations>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyConversations>>, TError>
}
/**
 * Those with a message, on rides to come or over for less than 15 days, or written in since. Read it when the app opens and whenever a message event names a conversation that is not in it
 * @summary The conversations of the caller
 */
export function useListMyConversations<
  TData = Awaited<ReturnType<typeof listMyConversations>>,
  TError = ErrorType<void>,
>(
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listMyConversations>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyConversations>>, TError>
} {
  const queryOptions = getListMyConversationsQueryOptions(options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listMyConversations>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * Those with a message, on rides to come or over for less than 15 days, or written in since. Read it when the app opens and whenever a message event names a conversation that is not in it
 * @summary The conversations of the caller
 */
export const prefetchListMyConversationsQuery = async <
  TData = Awaited<ReturnType<typeof listMyConversations>>,
  TError = ErrorType<void>,
>(
  queryClient: QueryClient,
  options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof listMyConversations>>, TError, TData>>
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getListMyConversationsQueryOptions(options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}

/**
 * The discussion of the ride, by anyone in the team, or the channel of a group, by its captain or an organizer. Already open, it is returned as it is
 * @summary Open a conversation of a ride
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const openRideConversation = (
  teamSlug: string,
  rideSlug: string,
  rideConversationRequest: BodyType<RideConversationRequest>,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<ConversationDto>(
    {
      url: `/api/teams/${teamSlug}/rides/${rideSlug}/conversations`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: rideConversationRequest,
      signal,
    },
    options
  )
}

export const getOpenRideConversationMutationKey = () => ['openRideConversation'] as const

export const getOpenRideConversationMutationOptions = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof openRideConversation>>,
    TError,
    OpenRideConversationMutationVariables,
    TContext
  >
  request?: SecondParameter<typeof axiosMutator>
}): UseMutationOptions<
  Awaited<ReturnType<typeof openRideConversation>>,
  TError,
  OpenRideConversationMutationVariables,
  TContext
> => {
  const mutationKey = getOpenRideConversationMutationKey()
  const { mutation: mutationOptions, request: requestOptions } = options
    ? options.mutation && 'mutationKey' in options.mutation && options.mutation.mutationKey
      ? options
      : { ...options, mutation: { ...options.mutation, mutationKey } }
    : { mutation: { mutationKey }, request: undefined }

  const mutationFn: MutationFunction<
    Awaited<ReturnType<typeof openRideConversation>>,
    OpenRideConversationMutationVariables
  > = (props) => {
    const { teamSlug, rideSlug, data } = props ?? {}

    return openRideConversation(teamSlug, rideSlug, data, requestOptions)
  }

  return { mutationFn, ...mutationOptions }
}

export type OpenRideConversationMutationResult = NonNullable<
  Awaited<ReturnType<typeof openRideConversation>>
>
export type OpenRideConversationMutationBody = BodyType<RideConversationRequest>
export type OpenRideConversationMutationError = ErrorType<void | ErrorResponse>
export type OpenRideConversationMutationVariables = {
  /** Team URL slug */
  teamSlug: string
  /** Ride URL slug */
  rideSlug: string
  data: BodyType<RideConversationRequest>
}

/**
 * The discussion of the ride, by anyone in the team, or the channel of a group, by its captain or an organizer. Already open, it is returned as it is
 * @summary Open a conversation of a ride
 */
export const useOpenRideConversation = <
  TError = ErrorType<void | ErrorResponse>,
  TContext = unknown,
>(
  options?: {
    mutation?: UseMutationOptions<
      Awaited<ReturnType<typeof openRideConversation>>,
      TError,
      OpenRideConversationMutationVariables,
      TContext
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseMutationResult<
  Awaited<ReturnType<typeof openRideConversation>>,
  TError,
  OpenRideConversationMutationVariables,
  TContext
> => {
  return useMutation(getOpenRideConversationMutationOptions(options), queryClient)
}
/**
 * Its discussion, open to the whole team, and the channel of each of its groups
 * @summary The conversations of a ride
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const getRideConversations = (
  teamSlug: string,
  rideSlug: string,
  options?: SecondParameter<typeof axiosMutator>,
  signal?: AbortSignal
) => {
  return axiosMutator<RideConversationsDto>(
    { url: `/api/teams/${teamSlug}/rides/${rideSlug}/conversations`, method: 'GET', signal },
    options
  )
}

export const getGetRideConversationsQueryKey = (teamSlug: string, rideSlug: string) => {
  const queryKey = [`/api/teams/${teamSlug}/rides/${rideSlug}/conversations`] as const
  return queryKey as DataTag<
    typeof queryKey,
    Awaited<ReturnType<typeof getRideConversations>>,
    ErrorType<void | ErrorResponse>
  >
}

export const getGetRideConversationsQueryOptions = <
  TData = Awaited<ReturnType<typeof getRideConversations>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRideConversations>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
) => {
  const { query: queryOptions, request: requestOptions } = options ?? {}

  const queryKey = queryOptions?.queryKey ?? getGetRideConversationsQueryKey(teamSlug, rideSlug)

  const queryFn: QueryFunction<Awaited<ReturnType<typeof getRideConversations>>> = ({ signal }) =>
    getRideConversations(teamSlug, rideSlug, requestOptions, signal)

  return {
    queryKey,
    queryFn,
    enabled:
      teamSlug !== null && teamSlug !== undefined && rideSlug !== null && rideSlug !== undefined,
    ...queryOptions,
  } as UseQueryOptions<Awaited<ReturnType<typeof getRideConversations>>, TError, TData> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideConversations>>, TError>
  }
}

export type GetRideConversationsQueryResult = NonNullable<
  Awaited<ReturnType<typeof getRideConversations>>
>
export type GetRideConversationsQueryError = ErrorType<void | ErrorResponse>

/**
 * Its discussion, open to the whole team, and the channel of each of its groups
 * @summary The conversations of a ride
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideConversations<
  TData = Awaited<ReturnType<typeof getRideConversations>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options: {
    query: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRideConversations>>, TError, TData>
    > &
      Pick<
        DefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRideConversations>>,
          TError,
          Awaited<ReturnType<typeof getRideConversations>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): DefinedUseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideConversations>>, TError>
}
/**
 * Its discussion, open to the whole team, and the channel of each of its groups
 * @summary The conversations of a ride
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideConversations<
  TData = Awaited<ReturnType<typeof getRideConversations>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRideConversations>>, TError, TData>
    > &
      Pick<
        UndefinedInitialDataOptions<
          Awaited<ReturnType<typeof getRideConversations>>,
          TError,
          Awaited<ReturnType<typeof getRideConversations>>
        >,
        'initialData'
      >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideConversations>>, TError>
}
/**
 * Its discussion, open to the whole team, and the channel of each of its groups
 * @summary The conversations of a ride
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideConversations<
  TData = Awaited<ReturnType<typeof getRideConversations>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRideConversations>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideConversations>>, TError>
}
/**
 * Its discussion, open to the whole team, and the channel of each of its groups
 * @summary The conversations of a ride
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export function useGetRideConversations<
  TData = Awaited<ReturnType<typeof getRideConversations>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRideConversations>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  },
  queryClient?: QueryClient
): UseQueryResult<TData, TError> & {
  queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideConversations>>, TError>
} {
  const queryOptions = getGetRideConversationsQueryOptions(teamSlug, rideSlug, options)

  const query = useQuery(queryOptions, queryClient) as UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getRideConversations>>, TError>
  }

  return withQueryKey(query, queryOptions.queryKey)
}

/**
 * Its discussion, open to the whole team, and the channel of each of its groups
 * @summary The conversations of a ride
 * @param teamSlug Team URL slug
 * @param rideSlug Ride URL slug
 */
export const prefetchGetRideConversationsQuery = async <
  TData = Awaited<ReturnType<typeof getRideConversations>>,
  TError = ErrorType<void | ErrorResponse>,
>(
  queryClient: QueryClient,
  teamSlug: string,
  rideSlug: string,
  options?: {
    query?: Partial<
      UseQueryOptions<Awaited<ReturnType<typeof getRideConversations>>, TError, TData>
    >
    request?: SecondParameter<typeof axiosMutator>
  }
): Promise<QueryClient> => {
  const queryOptions = getGetRideConversationsQueryOptions(teamSlug, rideSlug, options)

  await queryClient.query(queryOptions).catch(() => {})

  return queryClient
}
