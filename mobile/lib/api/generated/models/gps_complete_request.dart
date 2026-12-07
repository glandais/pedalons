// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'gps_complete_request.freezed.dart';
part 'gps_complete_request.g.dart';

/// Completes a GPS service connection started by the mobile app
@Freezed()
abstract class GpsCompleteRequest with _$GpsCompleteRequest {
  const factory GpsCompleteRequest({
    /// Authorization code the OAuth callback handed to the app
    required String code,

    /// OAuth state the callback handed to the app
    required String state,
  }) = _GpsCompleteRequest;

  factory GpsCompleteRequest.fromJson(Map<String, Object?> json) =>
      _$GpsCompleteRequestFromJson(json);
}
