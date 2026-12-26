// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:dio/dio.dart' hide Headers;
import 'package:retrofit/retrofit.dart';
import 'package:retrofit/error_logger.dart';

import '../models/create_join_request_request.dart';
import '../models/join_request_dto.dart';
import '../models/join_request_list_response.dart';
import '../models/member_dto.dart';

part 'team_join_requests_client.g.dart';

@RestApi()
abstract class TeamJoinRequestsClient {
  factory TeamJoinRequestsClient(Dio dio, {String? baseUrl}) =
      _TeamJoinRequestsClient;

  /// Ask to join a team.
  ///
  /// For a visible team that is not open to free joining. The team's administrators are notified. Asking again while a request is pending returns it. A private team answers a non-member as an unknown one. Since 23.3.0.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/teams/{teamSlug}/join-requests')
  Future<JoinRequestDto> requestToJoin({
    @Path('teamSlug') required String teamSlug,
    @Body() required CreateJoinRequestRequest body,
  });

  /// List the pending requests to join.
  ///
  /// Administrators only, oldest first. Since 23.3.0.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [page] - Page number.
  ///
  /// [size] - Page size, at most 100.
  @GET('/api/teams/{teamSlug}/join-requests')
  Future<JoinRequestListResponse> listJoinRequests({
    @Path('teamSlug') required String teamSlug,
    @Query('page') int? page = 0,
    @Query('size') int? size = 50,
  });

  /// Withdraw my request to join.
  ///
  /// Nothing pending is fine. Since 23.3.0.
  ///
  /// [teamSlug] - Team URL slug.
  @DELETE('/api/teams/{teamSlug}/join-requests/mine')
  Future<void> withdrawJoinRequest({
    @Path('teamSlug') required String teamSlug,
  });

  /// Accept a request to join.
  ///
  /// Administrators only. The person becomes a member and is notified. A full team leaves the request pending. Since 23.3.0.
  ///
  /// [requestId] - Request ID.
  ///
  /// [teamSlug] - Team URL slug.
  @POST('/api/teams/{teamSlug}/join-requests/{requestId}/accept')
  Future<MemberDto> acceptJoinRequest({
    @Path('requestId') required String requestId,
    @Path('teamSlug') required String teamSlug,
  });

  /// Decline a request to join.
  ///
  /// Administrators only. The person is told, without the name of who decided. Since 23.3.0.
  ///
  /// [requestId] - Request ID.
  ///
  /// [teamSlug] - Team URL slug.
  @POST('/api/teams/{teamSlug}/join-requests/{requestId}/decline')
  Future<void> declineJoinRequest({
    @Path('requestId') required String requestId,
    @Path('teamSlug') required String teamSlug,
  });
}
