// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'uuid.dart';

part 'message_request.freezed.dart';
part 'message_request.g.dart';

/// A message to send
@Freezed()
abstract class MessageRequest with _$MessageRequest {
  const factory MessageRequest({
    /// Drawn by the device for this message and kept until it is answered: sent again under the same id, it is still one message
    required String clientId,

    /// The text, plain
    required String text,

    /// Place (seq) of the message it answers
    int? replyToSeq,
  }) = _MessageRequest;

  factory MessageRequest.fromJson(Map<String, Object?> json) =>
      _$MessageRequestFromJson(json);
}
