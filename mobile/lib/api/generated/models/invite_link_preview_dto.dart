// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'invite_link_preview_dto.freezed.dart';
part 'invite_link_preview_dto.g.dart';

/// What an invitation link leads to
@Freezed()
abstract class InviteLinkPreviewDto with _$InviteLinkPreviewDto {
  const factory InviteLinkPreviewDto({
    /// Name of the team
    required String teamName,

    /// Set only when the caller is already a member of the team
    String? teamSlug,
  }) = _InviteLinkPreviewDto;

  factory InviteLinkPreviewDto.fromJson(Map<String, Object?> json) =>
      _$InviteLinkPreviewDtoFromJson(json);
}
