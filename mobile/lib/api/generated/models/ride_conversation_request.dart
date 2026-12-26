// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'ride_conversation_request.freezed.dart';
part 'ride_conversation_request.g.dart';

/// Which conversation of a ride to open
@Freezed()
abstract class RideConversationRequest with _$RideConversationRequest {
  const factory RideConversationRequest({
    /// ID (TSID) of a group, for its channel; null for the ride
    String? groupId,
  }) = _RideConversationRequest;

  factory RideConversationRequest.fromJson(Map<String, Object?> json) =>
      _$RideConversationRequestFromJson(json);
}
