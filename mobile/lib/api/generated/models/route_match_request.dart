// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'router_profile.dart';

part 'route_match_request.freezed.dart';
part 'route_match_request.g.dart';

@Freezed()
abstract class RouteMatchRequest with _$RouteMatchRequest {
  const factory RouteMatchRequest({
    /// Bicycle profile whose ride type the engine fits for: BIKE and FASTBIKE (road), GRAVEL, MTB. Any other profile is refused (VALIDATION).
    required String profile,

    /// The lines to fit, 1 to 8, each an encoded polyline (precision 6, latitude then longitude) ALREADY in the wanted direction: the server never reverses anything. Several lines because straight lines drawn on purpose stay as they are: the client only sends the pieces between them. Each is bounded in points and in length by the engine's announced limits; too large is ROUTING_SEGMENT_TOO_LONG, unreadable or under two distinct points is VALIDATION.
    required List<String> lines,

    /// Slug of the team the route is being drawn for. When present, the team must have the route planner enabled and the caller must be allowed to create routes in it. When absent, the domain's GPX planner must be enabled.
    String? teamSlug,
  }) = _RouteMatchRequest;

  factory RouteMatchRequest.fromJson(Map<String, Object?> json) =>
      _$RouteMatchRequestFromJson(json);
}
