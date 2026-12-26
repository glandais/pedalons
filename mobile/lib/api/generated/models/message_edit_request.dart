// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'message_edit_request.freezed.dart';
part 'message_edit_request.g.dart';

/// The corrected text of a message
@Freezed()
abstract class MessageEditRequest with _$MessageEditRequest {
  const factory MessageEditRequest({
    /// The text, plain
    required String text,
  }) = _MessageEditRequest;

  factory MessageEditRequest.fromJson(Map<String, Object?> json) =>
      _$MessageEditRequestFromJson(json);
}
