// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:dio/dio.dart' hide Headers;
import 'package:retrofit/retrofit.dart';
import 'package:retrofit/error_logger.dart';

import '../models/participant_list_response.dart';
import '../models/push_reach_dto.dart';
import '../models/ride_dto.dart';
import '../models/ride_group_story_dto.dart';
import '../models/ride_message_answer.dart';
import '../models/ride_message_request.dart';
import '../models/ride_participation_dto.dart';
import '../models/ride_request.dart';
import '../models/ride_stories_response.dart';
import '../models/ride_story_request.dart';
import '../models/ride_weather_dto.dart';
import '../models/roll_call_dto.dart';
import '../models/roll_call_request.dart';
import '../models/slug_change_request.dart';
import '../models/status_change_request.dart';

part 'rides_client.g.dart';

@RestApi()
abstract class RidesClient {
  factory RidesClient(Dio dio, {String? baseUrl}) = _RidesClient;

  /// Create ride.
  ///
  /// Create a new ride with optional groups.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/teams/{teamSlug}/rides')
  Future<RideDto> createRide({
    @Path('teamSlug') required String teamSlug,
    @Body() required RideRequest body,
  });

  /// Update ride.
  ///
  /// Update ride information. Requires organizer permissions.
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [body] - Name not received - field will be skipped.
  @PUT('/api/teams/{teamSlug}/rides/{rideSlug}')
  Future<RideDto> updateRide({
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
    @Body() required RideRequest body,
  });

  /// Get ride details.
  ///
  /// Get detailed ride information including groups.
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @GET('/api/teams/{teamSlug}/rides/{rideSlug}')
  Future<RideDto> getRide({
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
  });

  /// Delete ride.
  ///
  /// Soft delete a ride. Requires organizer permissions.
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @DELETE('/api/teams/{teamSlug}/rides/{rideSlug}')
  Future<void> deleteRide({
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
  });

  /// Who a cancellation can reach by push, counted.
  ///
  /// How many of the people a cancellation would notify (registered members whose group has not left, the caller left out) can get it as a push notification. A number only, rounded down to ten; none when it could point at someone, or once the group of someone registered has left. Zero people for a ride that is not published. Requires the right to edit the ride. Since 23.7.0.
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @GET('/api/teams/{teamSlug}/rides/{rideSlug}/cancellation-reach')
  Future<PushReachDto> getRideCancellationReach({
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
  });

  /// Join ride group.
  ///
  /// Join a ride group.
  ///
  /// [groupId] - Group ID (TSID).
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @POST('/api/teams/{teamSlug}/rides/{rideSlug}/groups/{groupId}/join')
  Future<RideParticipationDto> joinGroup({
    @Path('groupId') required String groupId,
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
  });

  /// Leave ride group.
  ///
  /// Leave a ride group.
  ///
  /// [groupId] - Group ID (TSID).
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @POST('/api/teams/{teamSlug}/rides/{rideSlug}/groups/{groupId}/leave')
  Future<void> leaveGroup({
    @Path('groupId') required String groupId,
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
  });

  /// Tick who is there.
  ///
  /// Ticks or unticks the named people and answers the whole list read again; whoever is no longer registered in the group is ignored. Same rights and window as the read. Since 23.6.0.
  ///
  /// [groupId] - Group ID (TSID).
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [body] - Name not received - field will be skipped.
  @PATCH('/api/teams/{teamSlug}/rides/{rideSlug}/groups/{groupId}/roll-call')
  Future<RollCallDto> markRollCall({
    @Path('groupId') required String groupId,
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
    @Body() required RollCallRequest body,
  });

  /// Read a group's roll call.
  ///
  /// Everyone registered in the group, ticked or not. Organizers, platform administrators, or the group's capitaine while a member of the team; never open to an application or a device. Open from 3 hours before the group's start to 30 days after it. Since 23.6.0.
  ///
  /// [groupId] - Group ID (TSID).
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @GET('/api/teams/{teamSlug}/rides/{rideSlug}/groups/{groupId}/roll-call')
  Future<RollCallDto> getRollCall({
    @Path('groupId') required String groupId,
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
  });

  /// Tell how a group's ride went.
  ///
  /// Writes the whole after-ride text of one group, once it has left; both fields empty removes it. Organizers, or the group's capitaine while a member of the team.
  ///
  /// [groupId] - Group ID (TSID).
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [body] - Name not received - field will be skipped.
  @PUT('/api/teams/{teamSlug}/rides/{rideSlug}/groups/{groupId}/story')
  Future<RideGroupStoryDto> saveRideStory({
    @Path('groupId') required String groupId,
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
    @Body() required RideStoryRequest body,
  });

  /// Switch ride group.
  ///
  /// Moves the caller from their group of the ride to this one, in one transaction: on any refusal the registration stays where it was. The same checks as join for the group joined (full, already left, ride cancelled or not readable). Switching to the group already joined changes nothing (200). The organisers are told of the new group as of a join.
  ///
  /// [groupId] - Group to move to (TSID).
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @POST('/api/teams/{teamSlug}/rides/{rideSlug}/groups/{groupId}/switch')
  Future<RideParticipationDto> switchGroup({
    @Path('groupId') required String groupId,
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
  });

  /// Download ride as a calendar file.
  ///
  /// One VEVENT for the ride, to add it on its own to a calendar. Readable by whoever may read the ride; no calendar token. It starts when the caller's group leaves when they are registered, at the ride's start otherwise; LOCATION is the start place's name, when the ride has one.
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @GET('/api/teams/{teamSlug}/rides/{rideSlug}/ics')
  Future<String> downloadRideIcs({
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
  });

  /// Message the people registered.
  ///
  /// Send a short plain-text message to the people registered to a published ride, all of them or one group, among the groups that have not left. Each receives it in their notifications (a RIDE_UPDATED whose changes are MESSAGE) and, unless turned off, as a push notification; never by e-mail. The sender does not receive it. It cannot be edited or withdrawn. Limited per ride and per person over 24 hours. Requires the right to edit the ride.
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/teams/{teamSlug}/rides/{rideSlug}/messages')
  Future<RideMessageAnswer> sendRideMessage({
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
    @Body() required RideMessageRequest body,
  });

  /// List ride participants.
  ///
  /// One page of the people registered to the ride, or to one of its groups, earliest registrations first, searchable by display name. The ride detail only embeds the first few; this is the whole list, with its total. Members of the team only (and platform administrators): member names are never sent to anyone else.
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [groupId] - Only this group of the ride (TSID); every group when absent.
  ///
  /// [page] - Page number (0-based).
  ///
  /// [search] - Search by display name.
  ///
  /// [size] - Page size.
  @GET('/api/teams/{teamSlug}/rides/{rideSlug}/participants')
  Future<ParticipantListResponse> getRideParticipants({
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
    @Query('page') int? page = 0,
    @Query('size') int? size = 50,
    @Query('groupId') String? groupId,
    @Query('search') String? search,
  });

  /// Permanently delete ride.
  ///
  /// Erase a soft-deleted ride and everything that hangs off it (groups, participations, comments, files). Same rights as restoring it. Irreversible. The plain delete stays a soft delete.
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @DELETE('/api/teams/{teamSlug}/rides/{rideSlug}/permanent')
  Future<void> purgeRide({
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
  });

  /// Change ride slug.
  ///
  /// Change ride URL slug. Requires organizer permissions.
  ///
  /// [rideSlug] - Current ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [body] - Name not received - field will be skipped.
  @PATCH('/api/teams/{teamSlug}/rides/{rideSlug}/slug')
  Future<RideDto> changeRideSlug({
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
    @Body() required SlugChangeRequest body,
  });

  /// Change ride status.
  ///
  /// Change the ride's status and nothing else — what a list row can do without the full ride. Same side effects as a status change through the update. Requires organizer permissions.
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [body] - Name not received - field will be skipped.
  @PATCH('/api/teams/{teamSlug}/rides/{rideSlug}/status')
  Future<RideDto> changeRideStatus({
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
    @Body() required StatusChangeRequest body,
  });

  /// What was written after a ride.
  ///
  /// Who came and how it went, per group that has left. Team members and platform administrators only; never open to an application or a device.
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @GET('/api/teams/{teamSlug}/rides/{rideSlug}/stories')
  Future<RideStoriesResponse> getRideStories({
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
  });

  /// Restore ride.
  ///
  /// Restore a soft-deleted ride. Requires organizer permissions.
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @POST('/api/teams/{teamSlug}/rides/{rideSlug}/undelete')
  Future<RideDto> undeleteRide({
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
  });

  /// Get ride weather.
  ///
  /// The forecast for the ride: at the meeting point when it leaves, then along each group's route at its estimated passages (group speed, else 25 km/h). Read from the server's cache only — the forecast is refreshed in the background, never on request. Readable by whoever may read the ride, and then always 200: the state is in status. Cache-Control: private, no-cache with an ETag (revalidate with If-None-Match, 304 when unchanged); no-store when status is UNAVAILABLE.
  ///
  /// [rideSlug] - Ride URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @GET('/api/teams/{teamSlug}/rides/{rideSlug}/weather')
  Future<RideWeatherDto> getRideWeather({
    @Path('rideSlug') required String rideSlug,
    @Path('teamSlug') required String teamSlug,
  });
}
