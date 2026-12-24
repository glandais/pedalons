// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'create_invite_link_request.freezed.dart';
part 'create_invite_link_request.g.dart';

/// Create the team's invitation link
@Freezed()
abstract class CreateInviteLinkRequest with _$CreateInviteLinkRequest {
  const factory CreateInviteLinkRequest({
    /// How many days the link stays usable, from now
    required int validityDays,
  }) = _CreateInviteLinkRequest;

  factory CreateInviteLinkRequest.fromJson(Map<String, Object?> json) =>
      _$CreateInviteLinkRequestFromJson(json);
}
