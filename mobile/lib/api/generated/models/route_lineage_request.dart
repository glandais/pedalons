// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'route_lineage_request.freezed.dart';
part 'route_lineage_request.g.dart';

/// The route a new route is a variant of, and the length they share
@Freezed()
abstract class RouteLineageRequest with _$RouteLineageRequest {
  const factory RouteLineageRequest({
    /// Slug of the parent route, in the same team
    required String parentSlug,

    /// Metres the variant shares with its parent, 0 or more. Read back capped at the variant's distance, which is not known when it is written.
    required double sharedM,
  }) = _RouteLineageRequest;

  factory RouteLineageRequest.fromJson(Map<String, Object?> json) =>
      _$RouteLineageRequestFromJson(json);
}
