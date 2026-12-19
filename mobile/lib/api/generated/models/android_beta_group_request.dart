// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'android_beta_group_request.freezed.dart';
part 'android_beta_group_request.g.dart';

/// Whether the member is in the testers' Google group
@Freezed()
abstract class AndroidBetaGroupRequest with _$AndroidBetaGroupRequest {
  const factory AndroidBetaGroupRequest({
    required bool added,
  }) = _AndroidBetaGroupRequest;

  factory AndroidBetaGroupRequest.fromJson(Map<String, Object?> json) =>
      _$AndroidBetaGroupRequestFromJson(json);
}
