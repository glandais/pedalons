// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:dio/dio.dart' hide Headers;
import 'package:retrofit/retrofit.dart';
import 'package:retrofit/error_logger.dart';

import '../models/android_beta_dto.dart';

part 'android_beta_client.g.dart';

@RestApi()
abstract class AndroidBetaClient {
  factory AndroidBetaClient(Dio dio, {String? baseUrl}) = _AndroidBetaClient;

  /// Ask to join the Android app's closed test.
  ///
  /// The Pédalons team adds the account's address to the testers' Google group by hand; the Play Store link follows by e-mail. Asking again has no effect.
  @POST('/api/users/me/android-beta')
  Future<AndroidBetaDto> joinAndroidBeta();

  /// Whether I asked to join the Android app's closed test
  @GET('/api/users/me/android-beta')
  Future<AndroidBetaDto> getMyAndroidBeta();
}
