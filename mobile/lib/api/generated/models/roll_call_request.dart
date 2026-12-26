// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'roll_call_mark.dart';

part 'roll_call_request.freezed.dart';
part 'roll_call_request.g.dart';

/// The ticks that changed, never the whole list: whoever is not named stays as they are, and the last write wins
@Freezed()
abstract class RollCallRequest with _$RollCallRequest {
  const factory RollCallRequest({
    /// At most 200, each person once
    required List<RollCallMark> marks,
  }) = _RollCallRequest;

  factory RollCallRequest.fromJson(Map<String, Object?> json) =>
      _$RollCallRequestFromJson(json);
}
