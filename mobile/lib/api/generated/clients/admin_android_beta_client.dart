// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:dio/dio.dart' hide Headers;
import 'package:retrofit/retrofit.dart';
import 'package:retrofit/error_logger.dart';

import '../models/admin_android_beta_signup_dto.dart';
import '../models/admin_android_beta_signup_list_response.dart';
import '../models/android_beta_group_request.dart';

part 'admin_android_beta_client.g.dart';

@RestApi()
abstract class AdminAndroidBetaClient {
  factory AdminAndroidBetaClient(Dio dio, {String? baseUrl}) =
      _AdminAndroidBetaClient;

  /// List the Android beta sign-ups.
  ///
  /// Every domain, newest first, with their member.
  ///
  /// [page] - Page number (0-indexed).
  ///
  /// [size] - Page size.
  @GET('/api/admin/android-beta-signups')
  Future<AdminAndroidBetaSignupListResponse> listAndroidBetaSignups({
    @Query('page') int? page = 0,
    @Query('size') int? size = 20,
  });

  /// Tell whether a member was added to the testers' Google group.
  ///
  /// The group itself is managed by hand on Google Groups. Once ticked, the store link is mailed to the member an hour later, unless it already was; unticking cancels it.
  ///
  /// [signupId] - Sign-up ID (TSID).
  ///
  /// [body] - Name not received - field will be skipped.
  @PUT('/api/admin/android-beta-signups/{signupId}/group')
  Future<AdminAndroidBetaSignupDto> setAndroidBetaGroup({
    @Path('signupId') required String signupId,
    @Body() required AndroidBetaGroupRequest body,
  });

  /// Mail the store link to a member now.
  ///
  /// For the first time or again. Cancels the automatic mail still owed, if any.
  ///
  /// [signupId] - Sign-up ID (TSID).
  @POST('/api/admin/android-beta-signups/{signupId}/link')
  Future<void> sendAndroidBetaLink({
    @Path('signupId') required String signupId,
  });
}
