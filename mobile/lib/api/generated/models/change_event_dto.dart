// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'change_event_dto_type_type.dart';

part 'change_event_dto.freezed.dart';
part 'change_event_dto.g.dart';

/// A change signal: what kind of object changed and how; read it again to see it
@Freezed()
abstract class ChangeEventDto with _$ChangeEventDto {
  const factory ChangeEventDto({
    /// Kind of object that changed
    required ChangeEventDtoTypeType type,

    /// API identifier of the object: the TSID for a route, ride or trip, the public UUID for a GPX preview
    required String id,

    /// What happened: CREATED, EDITED, STATUS, TRACK, ELEVATION_HD, DELETED, RESTORED, WEATHER, THUMBNAIL, STORY (a text written after a ride, since 23.5.0). Unknown values must be ignored.
    required List<String> natures,

    /// Slug of the owning team; null for a GPX preview (no team)
    String? team,

    /// Slug of the object; null for a GPX preview (see id)
    String? slug,

    /// The object's slug before this change, when the change gave it a new one (always with EDITED): a page open under the old address reads it again there, the server resolving the old slug
    String? previousSlug,
  }) = _ChangeEventDto;

  factory ChangeEventDto.fromJson(Map<String, Object?> json) =>
      _$ChangeEventDtoFromJson(json);
}
