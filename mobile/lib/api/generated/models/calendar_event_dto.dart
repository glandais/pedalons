// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'calendar_event_type.dart';
import 'instant.dart';
import 'status.dart';
import 'track_extent_dto.dart';

part 'calendar_event_dto.freezed.dart';
part 'calendar_event_dto.g.dart';

/// Calendar event data
@Freezed()
abstract class CalendarEventDto with _$CalendarEventDto {
  const factory CalendarEventDto({
    /// Event ID (TSID)
    required String id,

    /// Event title
    required String title,

    /// Event start date/time. For a ride the caller is registered to, the start of their group (RideGroupDto.startAt), which may differ from the ride's own when the group leaves at its own time; the ride's start (RideDto.dateTime) otherwise. For a trip, TripDto.dateTime. Same value as DTSTART in the iCalendar feeds.
    required String start,

    /// Is all-day event
    required bool allDay,

    /// Event type. A trip gives one TRIP event over all its days, with or without stages, plus one TRIP_STAGE event per stage.
    required String type,

    /// Team slug
    required String teamSlug,

    /// Team name
    required String teamName,

    /// Entity slug (ride, trip or stage)
    required String entitySlug,

    /// Whether the current user is registered to this ride or trip, or to the trip this stage belongs to. False for an anonymous caller.
    required bool registered,

    /// Publication status of the ride, trip or stage
    required String status,

    /// IANA zone of the ride, trip or stage, as its own DTO's timezone: start and end are rendezvous in it. The calendar grid itself stays in the reader's zone.
    required String timezone,

    /// Whether the ride, trip or stage is over, computed by the server when the response is built: its end (or its start, when it has no end) has passed. Independent of status.
    required bool finished,

    /// Event end date/time: the end the server computes for a ride (its latest group at its pace, 3 hours when nothing tells) or for a trip stage (its route at its pace, likewise) — the same as RideDto.endDateTime — and for a trip TripDto.endDateTime, the end of its latest stage. On an all-day trip or stage it is still that instant: it occupies every day up to it. Always after start: 3 hours after it when the computed end is not.
    String? end,

    /// Parent trip slug (for stages only)
    String? tripSlug,

    /// Name of the meeting place, null when the ride or stage has no start place, and always for a trip, whose stages name theirs. The LOCATION of the iCalendar feeds.
    String? startPlaceName,

    /// Distance in meters of the attached route — for a ride, that of its first group (in sort order) that has one; for a stage, its own; for a trip, the sum over its stages (TripDto.totalDistance). Null when there is none
    double? distance,

    /// Total elevation gain in meters of the same route or routes as distance, null when there is none
    double? elevationGain,

    /// Thumbnail image URL template (contains a {size} placeholder), light variant preferred. Falls back to the route's thumbnail when the trip or stage has none of its own; a ride has no such fallback. For a client that renders one picture and does not follow a colour scheme; prefer thumbnailLightUrl/thumbnailDarkUrl otherwise. Opaque URL: may carry a query string; substitute {size} only.
    String? thumbnailUrl,

    /// Light-scheme thumbnail image URL template (contains a {size} placeholder). Null when the event's picture exists only in a dark variant. Opaque URL: may carry a query string; substitute {size} only.
    String? thumbnailLightUrl,

    /// Dark-scheme thumbnail image URL template (contains a {size} placeholder). Null when the event's picture exists only in a light variant. Opaque URL: may carry a query string; substitute {size} only.
    String? thumbnailDarkUrl,

    /// Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture.
    TrackExtentDto? thumbnailExtent,

    /// Name of the ride group the current user joined. Null when not registered, and always null for trips and their stages, which have no groups.
    String? groupName,

    /// The distance in meters an agenda card shows to the caller, as RideDto.displayDistance: for a ride, the route of the group they joined when registered, else the route every group rides, else null (groups on different routes, or no route); for a trip stage, the stage's route; for a trip, the same sum as distance. Unlike distance, which is the first group's route whoever reads.
    double? displayDistance,

    /// The elevation gain in meters an agenda card shows to the caller, from the same route as displayDistance. Null whenever displayDistance is.
    double? displayElevationGain,
  }) = _CalendarEventDto;

  factory CalendarEventDto.fromJson(Map<String, Object?> json) =>
      _$CalendarEventDtoFromJson(json);
}
