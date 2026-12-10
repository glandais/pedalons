// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'route_lineage_dto.freezed.dart';
part 'route_lineage_dto.g.dart';

/// The route a route is a variant of, as the caller may see it
@Freezed()
abstract class RouteLineageDto with _$RouteLineageDto {
  const factory RouteLineageDto({
    /// Parent route ID (TSID)
    required String id,

    /// Parent route slug
    required String slug,

    /// Parent route name
    required String name,

    /// Metres the variant shares with this route, at most the variant's distance
    required double sharedM,
  }) = _RouteLineageDto;

  factory RouteLineageDto.fromJson(Map<String, Object?> json) =>
      _$RouteLineageDtoFromJson(json);
}
