// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'ride_message_request.freezed.dart';
part 'ride_message_request.g.dart';

/// A short message to the people registered to a ride
@Freezed()
abstract class RideMessageRequest with _$RideMessageRequest {
  const factory RideMessageRequest({
    /// Plain text; line breaks and runs of spaces are flattened to one space
    required String message,

    /// ID (TSID) of the one group to write to; absent for every group
    String? groupId,
  }) = _RideMessageRequest;

  factory RideMessageRequest.fromJson(Map<String, Object?> json) =>
      _$RideMessageRequestFromJson(json);
}
