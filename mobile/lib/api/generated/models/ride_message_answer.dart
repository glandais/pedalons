// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'ride_message_answer.freezed.dart';
part 'ride_message_answer.g.dart';

/// A message was sent
@Freezed()
abstract class RideMessageAnswer with _$RideMessageAnswer {
  const factory RideMessageAnswer({
    /// How many people it was written to, the sender left out
    required int recipientCount,
  }) = _RideMessageAnswer;

  factory RideMessageAnswer.fromJson(Map<String, Object?> json) =>
      _$RideMessageAnswerFromJson(json);
}
