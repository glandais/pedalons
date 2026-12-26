// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:dio/dio.dart' hide Headers;
import 'package:retrofit/retrofit.dart';
import 'package:retrofit/error_logger.dart';

import '../models/conversation_dto.dart';
import '../models/conversation_list_response.dart';
import '../models/conversation_notifications_request.dart';
import '../models/conversation_read_request.dart';
import '../models/conversation_state_request.dart';
import '../models/message_dto.dart';
import '../models/message_edit_request.dart';
import '../models/message_request.dart';
import '../models/messages_response.dart';
import '../models/ride_conversation_request.dart';
import '../models/ride_conversations_dto.dart';

part 'messaging_client.g.dart';

@RestApi()
abstract class MessagingClient {
  factory MessagingClient(Dio dio, {String? baseUrl}) = _MessagingClient;

  /// A conversation.
  ///
  /// With how many people read it.
  ///
  /// [conversationId] - Conversation ID (TSID).
  @GET('/api/conversations/{conversationId}')
  Future<ConversationDto> getConversation({
    @Path('conversationId') required String conversationId,
  });

  /// Send a message.
  ///
  /// Idempotent by clientId.
  ///
  /// [conversationId] - Conversation ID (TSID).
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/conversations/{conversationId}/messages')
  Future<MessageDto> sendMessage({
    @Path('conversationId') required String conversationId,
    @Body() required MessageRequest body,
  });

  /// Messages of a conversation.
  ///
  /// Without a parameter, the last page; with beforeSeq, the page before that place; with sinceRev, everything that changed since: messages, corrections, deletions. Applying the same answer twice changes nothing.
  ///
  /// [conversationId] - Conversation ID (TSID).
  ///
  /// [beforeSeq] - The messages before this place (seq); ignored with sinceRev.
  ///
  /// [sinceRev] - The rev of the last answer: what changed since.
  @GET('/api/conversations/{conversationId}/messages')
  Future<MessagesResponse> listMessages({
    @Path('conversationId') required String conversationId,
    @Query('beforeSeq') int? beforeSeq,
    @Query('sinceRev') int? sinceRev,
  });

  /// Correct one's own message.
  ///
  /// Within 15 minutes.
  ///
  /// [conversationId] - Conversation ID (TSID).
  ///
  /// [messageId] - Message ID (TSID).
  ///
  /// [body] - Name not received - field will be skipped.
  @PUT('/api/conversations/{conversationId}/messages/{messageId}')
  Future<MessageDto> editMessage({
    @Path('conversationId') required String conversationId,
    @Path('messageId') required String messageId,
    @Body() required MessageEditRequest body,
  });

  /// Delete a message.
  ///
  /// One's own, or anyone's for an organizer. The text is erased, its place stays.
  ///
  /// [conversationId] - Conversation ID (TSID).
  ///
  /// [messageId] - Message ID (TSID).
  @DELETE('/api/conversations/{conversationId}/messages/{messageId}')
  Future<void> deleteMessage({
    @Path('conversationId') required String conversationId,
    @Path('messageId') required String messageId,
  });

  /// Choose what is pushed of a conversation.
  ///
  /// For the caller only.
  ///
  /// [conversationId] - Conversation ID (TSID).
  ///
  /// [body] - Name not received - field will be skipped.
  @PUT('/api/conversations/{conversationId}/notifications')
  Future<ConversationDto> setConversationNotifications({
    @Path('conversationId') required String conversationId,
    @Body() required ConversationNotificationsRequest body,
  });

  /// Mark a conversation as read.
  ///
  /// Up to a place; never goes back.
  ///
  /// [conversationId] - Conversation ID (TSID).
  ///
  /// [body] - Name not received - field will be skipped.
  @PUT('/api/conversations/{conversationId}/read')
  Future<void> markConversationRead({
    @Path('conversationId') required String conversationId,
    @Body() required ConversationReadRequest body,
  });

  /// Close or reopen a conversation.
  ///
  /// Organizers of the team only. Closed, it is still read.
  ///
  /// [conversationId] - Conversation ID (TSID).
  ///
  /// [body] - Name not received - field will be skipped.
  @PUT('/api/conversations/{conversationId}/state')
  Future<ConversationDto> setConversationState({
    @Path('conversationId') required String conversationId,
    @Body() required ConversationStateRequest body,
  });

  /// The conversations of the caller.
  ///
  /// Those with a message, on rides to come or over for less than 15 days, or written in since. Read it when the app opens and whenever a message event names a conversation that is not in it.
  @GET('/api/me/conversations')
  Future<ConversationListResponse> listMyConversations();

  /// Open a conversation of a ride.
  ///
  /// The discussion of the ride, by anyone in the team, or the channel of a group, by its captain or an organizer. Already open, it is returned as it is.
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/teams/{teamSlug}/rides/{rideSlug}/conversations')
  Future<ConversationDto> openRideConversation({
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
    @Body() required RideConversationRequest body,
  });

  /// The conversations of a ride.
  ///
  /// Its discussion, open to the whole team, and the channel of each of its groups.
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @GET('/api/teams/{teamSlug}/rides/{rideSlug}/conversations')
  Future<RideConversationsDto> getRideConversations({
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
  });
}
