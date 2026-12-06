// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'error_code.dart';
import 'error_details.dart';
import 'route_in_use_usage_dto.dart';

part 'route_in_use_details.freezed.dart';
part 'route_in_use_details.g.dart';

@Freezed()
abstract class RouteInUseDetails with _$RouteInUseDetails {
  const factory RouteInUseDetails({
    /// Type
    required String type,

    /// Distinct rides with at least one group on the route, deleted or not
    required int rides,

    /// Trips whose own route is this one, deleted or not
    required int trips,

    /// Trip stages on the route, deleted or not
    required int stages,

    /// Where the route is used, most recent first, at most 50. Empty when the caller may not read the trash of the team: only the counts are then given.
    required List<RouteInUseUsageDto> usages,

    /// More usages exist than the list holds
    required bool truncated,
  }) = _RouteInUseDetails;

  factory RouteInUseDetails.fromJson(Map<String, Object?> json) =>
      _$RouteInUseDetailsFromJson(json);
}
