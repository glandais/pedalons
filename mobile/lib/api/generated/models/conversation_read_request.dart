// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'conversation_read_request.freezed.dart';
part 'conversation_read_request.g.dart';

/// How far the caller read a conversation
@Freezed()
abstract class ConversationReadRequest with _$ConversationReadRequest {
  const factory ConversationReadRequest({
    /// Place (seq) of the last message read; never goes back
    required int seq,
  }) = _ConversationReadRequest;

  factory ConversationReadRequest.fromJson(Map<String, Object?> json) =>
      _$ConversationReadRequestFromJson(json);
}
