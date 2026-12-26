// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'roll_call_mark.freezed.dart';
part 'roll_call_mark.g.dart';

/// One person's tick
@Freezed()
abstract class RollCallMark with _$RollCallMark {
  const factory RollCallMark({
    /// User ID (TSID)
    required String userId,

    /// Whether the person is there
    required bool present,
  }) = _RollCallMark;

  factory RollCallMark.fromJson(Map<String, Object?> json) =>
      _$RollCallMarkFromJson(json);
}
