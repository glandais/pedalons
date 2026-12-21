// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'dart:convert';

import 'package:dio/dio.dart' hide Headers;
import 'package:retrofit/retrofit.dart';
import 'package:retrofit/error_logger.dart';

import '../models/gpx_import_response.dart';
import '../models/line_elevation_request.dart';
import '../models/line_elevation_response.dart';
import '../models/route_match_request.dart';
import '../models/route_match_response.dart';
import '../models/router_engines_response.dart';
import '../models/router_request.dart';
import '../models/router_response.dart';

part 'router_client.g.dart';

@RestApi()
abstract class RouterClient {
  factory RouterClient(Dio dio, {String? baseUrl}) = _RouterClient;

  /// Calculate route.
  ///
  /// Calculate a route between two points using the Stadia Maps routing API, or, with engine PEDALONS on a bicycle profile, the engine of osm-route-details, which falls back silently on Stadia Maps when it cannot answer. Each call is billed against a monthly quota, so the checks come first: with teamSlug, the caller must be allowed to create routes in that team and the team must have the route planner enabled; without it, the domain's GPX planner must be enabled. Otherwise ROUTE_PLANNER_DISABLED. Once the planner quota the save would draw on is spent — the team's with teamSlug, the caller's own without — the calculation is refused with PLANNER_QUOTA_REACHED (403); past the caller's calculations of the UTC day, whatever the plan, with ROUTING_DAILY_LIMIT_REACHED (429, Retry-After). Routing failures have their own codes: ROUTING_SEGMENT_TOO_LONG and ROUTING_NO_ROUTE (400), ROUTING_QUOTA_EXCEEDED and ROUTING_UNAVAILABLE (503).
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/router')
  Future<RouterResponse> route({
    @Body() required RouterRequest body,
  });

  /// Read the relief of straight lines.
  ///
  /// Processes each straight line with the FAST elevations, as a routed leg, and returns its densified track with the ascent accumulated up to each point. Nothing is stored and the routing provider is not called. Same rights as the route calculation: with teamSlug, the caller must be allowed to create routes in that team and the team must have the route planner enabled; without it, the domain's GPX planner must be enabled.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/router/elevation')
  Future<LineElevationResponse> lineElevation({
    @Body() required LineElevationRequest body,
  });

  /// List the routing engines on offer.
  ///
  /// The engines the planner can ask for a leg and the profiles each calculates. STADIA is always there with every profile; PEDALONS (BIKE, FASTBIKE, GRAVEL and MTB) only when the service behind it is configured and announces itself ready, read on its cached capabilities. Same rights as the route calculation: with teamSlug, the caller must be allowed to create routes in that team and the team must have the route planner enabled; without it, the domain's GPX planner must be enabled. Calls no engine and counts for nothing in the daily calculations.
  @GET('/api/router/engines')
  Future<RouterEnginesResponse> routerEngines({
    @Query('teamSlug') String? teamSlug,
  });

  /// Load a GPX file into the route editor.
  ///
  /// Processes a GPX file with the FAST elevations and returns its tracks as polylines, with the ascent accumulated up to each point. Nothing is stored and the routing provider is not called. Same rights as the route calculation: with teamSlug, the caller must be allowed to create routes in that team and the team must have the route planner enabled; without it, the domain's GPX planner must be enabled.
  ///
  /// [gpxFile] - Name not received - field will be skipped.
  ///
  /// [teamSlug] - Name not received - field will be skipped.
  @MultiPart()
  @POST('/api/router/import-gpx')
  Future<GpxImportResponse> importGpx({
    @Part(name: 'gpxFile') MultipartFile? gpxFile,
    @Part(name: 'teamSlug') String? teamSlug,
  });

  /// Fit lines on the road graph.
  ///
  /// Fits each line, already in the direction it will be ridden (reversing a route, a round trip), on the road graph of the engine of osm-route-details so that it can be ridden that way, and flags what the engine could not make legal. 1 to 8 lines: straight lines drawn on purpose stay as they are, the client only sends the pieces between them. Bicycle profiles only (BIKE, FASTBIKE, GRAVEL, MTB). Never falls back on Stadia Maps: the engine not offered (GET /api/router/engines lists the option MATCH), too old, overloaded or too slow is ROUTING_UNAVAILABLE (503); a line the engine cannot fit is ROUTING_NO_ROUTE (400). All or nothing. Same checks as the route calculation, once per request whatever the number of lines: with teamSlug, the caller must be allowed to create routes in that team and the team must have the route planner enabled; without it, the domain's GPX planner must be enabled (ROUTE_PLANNER_DISABLED); once the planner quota is spent, PLANNER_QUOTA_REACHED (403); the request takes ONE point of the caller's daily calculations (ROUTING_DAILY_LIMIT_REACHED, 429). Nothing is stored. A route saved from fitted lines keeps counting in the planner quota: the client marks the source generated (PlannerSource.generated).
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/router/match')
  Future<RouteMatchResponse> routerMatch({
    @Body() required RouteMatchRequest body,
  });
}
