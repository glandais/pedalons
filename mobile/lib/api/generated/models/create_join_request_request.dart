// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'create_join_request_request.freezed.dart';
part 'create_join_request_request.g.dart';

/// Ask to join a team
@Freezed()
abstract class CreateJoinRequestRequest with _$CreateJoinRequestRequest {
  const factory CreateJoinRequestRequest({
    /// Optional free text for the team's administrators, up to 280 characters. Erased when the request is answered or withdrawn; a report of the request keeps its own copy
    String? message,
  }) = _CreateJoinRequestRequest;

  factory CreateJoinRequestRequest.fromJson(Map<String, Object?> json) =>
      _$CreateJoinRequestRequestFromJson(json);
}
