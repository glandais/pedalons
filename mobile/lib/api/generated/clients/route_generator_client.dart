// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:dio/dio.dart' hide Headers;
import 'package:retrofit/retrofit.dart';
import 'package:retrofit/error_logger.dart';

import '../models/route_dto.dart';
import '../models/route_generator_catalog_response.dart';
import '../models/route_generator_request.dart';
import '../models/route_generator_response.dart';
import '../models/route_generator_type.dart';
import '../models/route_retouch_offer_dto.dart';
import '../models/route_retouch_request.dart';
import '../models/route_retouch_response.dart';
import '../models/save_generated_route_request.dart';
import '../models/save_retouched_route_request.dart';

part 'route_generator_client.g.dart';

@RestApi()
abstract class RouteGeneratorClient {
  factory RouteGeneratorClient(Dio dio, {String? baseUrl}) =
      _RouteGeneratorClient;

  /// Propose routes that favour the team's own roads.
  ///
  /// Proposes one to three routes, loops or one-way, from the roads a route of the team already rides (prepared every night for the generator) and the rest of the map: the cursor `discovery` goes from the team's roads only (0) to no preference (1), default 0.25. The engine is osm-route-details and covers one region for now (GENERATOR_OUT_OF_COVERAGE elsewhere); each route was checked by an independent checker of the engine and by a geometric sanity check here. Ascent and descent are computed from the fast elevation profile and are absent when it was not ready in time. Same rights as the route planner: the caller must be allowed to create routes in the team and the team must have its route planner on (ROUTE_PLANNER_DISABLED otherwise). Nothing is stored, no routing provider is called and nothing is counted, but a team whose planner quota of the month is spent is refused (PLANNER_QUOTA_REACHED, 403, scope TEAM). Failures have their own codes, all 400: GENERATOR_START_TOO_FAR and GENERATOR_END_TOO_FAR (no suitable road near), GENERATOR_DISTANCE_TOO_SHORT, GENERATOR_NETWORK_TOO_SMALL, GENERATOR_OUT_OF_COVERAGE, GENERATOR_NETWORK_NOT_READY (the team's roads are not prepared yet; discovery needs no preparation) and GENERATOR_NO_ROUTE. At most 30 requests per user in 15 minutes (ROUTE_GENERATOR_RATE_LIMITED, 429 with Retry-After); ROUTE_GENERATOR_BUSY (503) when the engine has no free slot or took too long, GENERATOR_UNAVAILABLE (503) when it is off or unreachable.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/teams/{teamSlug}/route-generator')
  Future<RouteGeneratorResponse> generateRoutes({
    @Path('teamSlug') required String teamSlug,
    @Body() required RouteGeneratorRequest body,
  });

  /// The loops the generator prepared during the night from the team's usual start.
  ///
  /// Every night, for the usual start of the team (its default start place, otherwise its location), the generator prepares one loop per bearing (8), per distance band (50, 80 and 110 km by default) and per ride type (ROAD, and GRAVEL when the team rides gravel or MTB routes), kept among several generations as the one with the smallest share of the team's roads, at the default cursor: routes unlike the ones the team already rides, the team's roads first all the same. This returns those of the ride type asked (ROAD by default; MTB has none) and of the band nearest the distance asked (10 to 200 km, 50 by default). Empty when nothing is prepared: the catalog is off, the start moved since the night, a new team. Instant: nothing is computed, no engine is called, nothing is counted and there is no rate limit; the rights are those of the generation (the caller must be allowed to create routes in the team, ROUTE_PLANNER_DISABLED when the generator is off, PLANNER_QUOTA_REACHED when the team's planner quota of the month is spent). Only the team's own routes, never another team's.
  ///
  /// [distanceKm] - Wished distance in kilometres, 10 to 200, 50 by default.
  ///
  /// [type] - Ride type, ROAD by default.
  @GET('/api/teams/{teamSlug}/route-generator/catalog')
  Future<RouteGeneratorCatalogResponse> getRouteGeneratorCatalog({
    @Path('teamSlug') required String teamSlug,
    @Query('distanceKm') double? distanceKm,
    @Query('type') RouteGeneratorType? type,
  });

  /// Save a proposal of the generator as a route.
  ///
  /// The body carries the request of generateRoutes and the fingerprint of the chosen candidate. The server computes the generation again, which costs one request of the shared window of 30 per 15 minutes and the time of a generation, and saves the proposal whose fingerprint matches as a new route. Otherwise 409 ROUTE_PROPOSAL_CHANGED and nothing is stored (the team's roads prepared again in the night, a new engine, an unpaved share searched for in limited time). The save counts one planner save of the team, like the site's (PLANNER_QUOTA_REACHED, 403, scope TEAM, once the quota is spent). Visibility defaults to TEAM in a private team and PUBLIC_UNLISTED otherwise. Same rights as createRoute; the failures of generateRoutes apply.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/teams/{teamSlug}/route-generator/routes')
  Future<RouteDto> saveGeneratedRoute({
    @Path('teamSlug') required String teamSlug,
    @Body() required SaveGeneratedRouteRequest body,
  });

  /// Propose changes to a saved route: a total distance, or a new finish.
  ///
  /// Proposes one to three routes that change ONE stretch of the saved route and keep the rest as it was drawn, by asking the route generator's engine (osm-route-details): `targetDistanceKm` aims at a total distance (within the offer's bounds, 30 percent of the route at most), `end` moves the finish (a point, or a place of the team); exactly one of the two. Each proposal carries the whole polyline and the indices of the stretch that changed. Ascent and descent come from the same profile for the original (`originalAscentM`) and the proposals. Nothing is stored and nothing is counted: the proposal is opened in the planner as a new route, and its save counts. A team whose planner quota of the month is spent is refused (PLANNER_QUOTA_REACHED, 403, scope TEAM). Same rights as the route planner plus reading the route; the route's street edges must be computed for its current track (ROUTE_RETOUCH_NOT_READY otherwise: nothing is computed on the fly). Refusals are answers, all 400: ROUTE_RETOUCH_NO_SHORTER (shortening fails about four times in ten, a normal case), ROUTE_RETOUCH_NO_PROPOSAL, ROUTE_RETOUCH_ORDER_ANOMALY (about one track in twenty), ROUTE_RETOUCH_CHANGE_TOO_SMALL, ROUTE_RETOUCH_CHANGE_TOO_LARGE, ROUTE_RETOUCH_END_UNREACHABLE, ROUTE_RETOUCH_UNSUPPORTED, ROUTE_RETOUCH_NOT_READY, GENERATOR_END_TOO_FAR, GENERATOR_OUT_OF_COVERAGE. The 30 requests per 15 minutes of the route generator are shared (ROUTE_GENERATOR_RATE_LIMITED, 429 with Retry-After); ROUTE_GENERATOR_BUSY (503), GENERATOR_UNAVAILABLE (503, also when the engine does not announce route edits: nothing is sent to it).
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/teams/{teamSlug}/routes/{routeSlug}/retouch')
  Future<RouteRetouchResponse> retouchRoute({
    @Path('routeSlug') required String routeSlug,
    @Path('teamSlug') required String teamSlug,
    @Body() required RouteRetouchRequest body,
  });

  /// Whether a route can be retouched by the caller, and within which bounds.
  ///
  /// Answers 200 whatever the outcome: `available` and, when not, `unavailableReason` (NOT_ALLOWED and ENGINE_UNAVAILABLE and UNSUPPORTED: show nothing; NOT_READY: the route's analysis is not finished, show the action disabled). The offer comes from the engine's capabilities (a generator engine that cannot edit offers nothing) and from the head of the route's stored documents: nothing is computed, the engine is not called and no request is counted. The route must be readable by the caller (404 otherwise).
  @GET('/api/teams/{teamSlug}/routes/{routeSlug}/retouch')
  Future<RouteRetouchOfferDto> getRouteRetouchOffer({
    @Path('routeSlug') required String routeSlug,
    @Path('teamSlug') required String teamSlug,
  });

  /// Save a proposal of a retouch as a new route, a variant of the original.
  ///
  /// The body carries the request of retouchRoute and the fingerprint of the chosen candidate. The server computes the retouch again, which costs one request of the shared window of 30 per 15 minutes and the time of a generation, and saves the proposal whose fingerprint matches as a new route. Otherwise 409 ROUTE_PROPOSAL_CHANGED and nothing is stored (the team's roads prepared again in the night, a new engine, an unpaved share searched for in limited time). The save counts one planner save of the team, like the site's (PLANNER_QUOTA_REACHED, 403, scope TEAM, once the quota is spent). Visibility defaults to TEAM in a private team or when the original is TEAM, and PUBLIC_UNLISTED otherwise. The route is a variant of the original, which is left unchanged. Same rights as createRoute; the failures of retouchRoute apply.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/teams/{teamSlug}/routes/{routeSlug}/retouch/routes')
  Future<RouteDto> saveRetouchedRoute({
    @Path('routeSlug') required String routeSlug,
    @Path('teamSlug') required String teamSlug,
    @Body() required SaveRetouchedRouteRequest body,
  });
}
