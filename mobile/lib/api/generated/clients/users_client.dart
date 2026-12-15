// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'dart:convert';

import 'package:dio/dio.dart' hide Headers;
import 'package:retrofit/retrofit.dart';
import 'package:retrofit/error_logger.dart';

import '../models/account_deletion_impact_dto.dart';
import '../models/list_view_mode.dart';
import '../models/paired_device_dto.dart';
import '../models/profile_summary_dto.dart';
import '../models/publication_list_response.dart';
import '../models/status.dart';
import '../models/update_user_request.dart';
import '../models/user_dto.dart';
import '../models/user_export_dto.dart';
import '../models/user_preferences_request.dart';

part 'users_client.g.dart';

@RestApi()
abstract class UsersClient {
  factory UsersClient(Dio dio, {String? baseUrl}) = _UsersClient;

  /// Download a personal data export.
  ///
  /// Download a prepared data export archive using the token from the notification email. Only its owner, signed in, may download it. The token is a query parameter, which the access log masks; a path segment would be logged in clear.
  ///
  /// [token] - Download token from the notification email.
  @GET('/api/export/download')
  Future<void> downloadDataExport({
    @Query('token') required String token,
  });

  /// Update current user.
  ///
  /// Update the current user's profile.
  ///
  /// [body] - Name not received - field will be skipped.
  @PUT('/api/users/me')
  Future<UserDto> updateMe({
    @Body() required UpdateUserRequest body,
  });

  /// Get current user.
  ///
  /// Get the current authenticated user's profile.
  @GET('/api/users/me')
  Future<UserDto> getMe();

  /// Delete current user.
  ///
  /// Delete the current user's account. The teams they administer and are the only member of are deleted with it; see GET /api/users/me/deletion-impact.
  @DELETE('/api/users/me')
  Future<void> deleteCurrentUser();

  /// Upload user avatar.
  ///
  /// Upload a new avatar image for the current user. Image will be resized to 256x256.
  ///
  /// [file] - Name not received - field will be skipped.
  @MultiPart()
  @POST('/api/users/me/avatar')
  Future<UserDto> uploadAvatar({
    @Part(name: 'file') MultipartFile? file,
  });

  /// Delete user avatar.
  ///
  /// Remove the current user's avatar.
  @DELETE('/api/users/me/avatar')
  Future<UserDto> deleteAvatar();

  /// Preview the deletion of the current user.
  ///
  /// What deleting the current user's account would do to their teams: the teams deleted with it (they administer them alone), and the teams that refuse the deletion (SOLE_TEAM_ADMIN, or SOLE_MIGRATED_TEAM_ADMIN for a team migrated from biketeam). Read-only.
  @GET('/api/users/me/deletion-impact')
  Future<AccountDeletionImpactDto> getMyDeletionImpact();

  /// List paired devices.
  ///
  /// The devices (Karoo, Garmin) paired with the current account by code and still able to renew their access, newest first. The GPS services the account is connected to are on the profile (connectedServices), not here.
  @GET('/api/users/me/devices')
  Future<List<PairedDeviceDto>> listPairedDevices();

  /// Unpair a device.
  ///
  /// Revoke the pairing of one device: its access token is refused at once (401), its renewal fails, and it must be paired again.
  ///
  /// [deviceId] - Pairing ID (TSID).
  @DELETE('/api/users/me/devices/{deviceId}')
  Future<void> unpairDevice({
    @Path('deviceId') required String deviceId,
  });

  /// Request a personal data export.
  ///
  /// Queue a GDPR export of the current user's data. The archive is built in the background and a download link is emailed when it is ready. Limited to one export per hour.
  @POST('/api/users/me/export')
  Future<UserExportDto> requestExport();

  /// Get the latest data export.
  ///
  /// Status of the current user's most recent export request, if any.
  @GET('/api/users/me/export')
  Future<UserExportDto> getLatestExport();

  /// Get a data export.
  ///
  /// Status of one of the current user's export requests.
  ///
  /// [exportId] - Export job identifier.
  @GET('/api/users/me/export/{exportId}')
  Future<UserExportDto> getExport({
    @Path('exportId') required String exportId,
  });

  /// List my participations.
  ///
  /// The rides and trips the current user is registered to, soonest first. Only publications the user may still see are returned: leaving a team removes its outings from this list.
  ///
  /// [from] - Start date filter (ISO format).
  ///
  /// [page] - Page number.
  ///
  /// [size] - Page size.
  ///
  /// [status] - Only publications with this status.
  ///
  /// [to] - End date filter (ISO format).
  ///
  /// [updatedSince] - Only the items whose own content was last written at or after this instant (inclusive: updatedAt >= updatedSince), compared with each item's updatedAt. An ISO-8601 instant with 'Z' or an offset, e.g. 2026-12-14T10:00:00Z; encode '+' as %2B. A date alone or a time without an offset is a 400; an empty value counts as omitted; a future instant is no error and usually yields an empty list. Narrows the list, never widens it: order and pagination are unchanged. Deleted items are not reported, except to whom the list already shows them (a team administrator, with deleted: true), and an item that leaves the caller's view is never reported: a client keeping a copy must re-read the full list from time to time. Counters, weather, thumbnails and the caller's own fields can change without updatedAt. For the next call, take the response's Date header (or the largest updatedAt received) minus a few minutes: a slow write can commit with an earlier updatedAt, and duplicates are harmless.
  ///
  /// [view] - How much of each row to send. COMPACT (case-insensitive) returns media.markdown empty and media.assets trimmed to the logo, the first image and the themed thumbnails — read 'excerpt' and 'thumbnailUrl' instead, both of which are present either way. The markdown body, the attachments, the GPX and FIT files and every image past the first are dropped. Omitted, or FULL, is the previous behaviour, byte for byte.
  @GET('/api/users/me/participations')
  Future<PublicationListResponse> listMyParticipations({
    @Query('page') int? page = 0,
    @Query('size') int? size = 20,
    @Query('from') String? from,
    @Query('status') Status? status,
    @Query('to') String? to,
    @Query('updatedSince') String? updatedSince,
    @Query('view') ListViewMode? view,
  });

  /// Update display preferences.
  ///
  /// Set the current user's unit system, colour scheme and language. A partial update: fields omitted (or sent null) are left unchanged. These live on the server so that a member who picks imperial units on their phone sees them on the web too, and so that reinstalling the app does not lose them.
  ///
  /// [body] - Name not received - field will be skipped.
  @PATCH('/api/users/me/preferences')
  Future<UserDto> updateMyPreferences({
    @Body() required UserPreferencesRequest body,
  });

  /// Summarise the current user's profile.
  ///
  /// What the profile overview shows next to each shortcut, in one request: the teams with the user's role, the passkey count, the paired devices, the number of blocked users and where notifications go. The display preferences, contactableByMembers and the connected GPS services are on GET /api/users/me and are not repeated, the user's outings on GET /api/users/me/participations. A fixed number of queries, whatever the amount of data.
  @GET('/api/users/me/profile-summary')
  Future<ProfileSummaryDto> getMyProfileSummary();
}
