// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'instant.dart';

part 'team_invite_link_dto.freezed.dart';
part 'team_invite_link_dto.g.dart';

/// The team's invitation link
@Freezed()
abstract class TeamInviteLinkDto with _$TeamInviteLinkDto {
  const factory TeamInviteLinkDto({
    /// Whether the team has a usable link
    required bool active,

    /// The link to share. Whoever holds it can join the team
    String? url,

    /// When the link stops working
    String? expiresAt,
  }) = _TeamInviteLinkDto;

  factory TeamInviteLinkDto.fromJson(Map<String, Object?> json) =>
      _$TeamInviteLinkDtoFromJson(json);
}
