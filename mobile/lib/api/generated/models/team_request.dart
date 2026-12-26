// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'media_dto.dart';
import 'team_meeting_place_request.dart';
import 'team_request_geometry.dart';
import 'visibility.dart';

part 'team_request.freezed.dart';
part 'team_request.g.dart';

/// Team creation request
@Freezed()
abstract class TeamRequest with _$TeamRequest {
  const factory TeamRequest({
    /// Team name
    required String name,

    /// Media
    required MediaDto media,

    /// Team visibility. Any of the three, at creation and on update. Going private makes the team's public content team-only.
    required String visibility,

    /// Trips enabled for team
    required bool enableTrips,

    /// Ads enabled for team
    required bool enableAds,

    /// Posts enabled for team
    required bool enablePosts,

    /// Rides enabled for team
    required bool enableRides,

    /// Routes enabled for team
    required bool enableRoutes,

    /// Member directory readable by every member, not just administrators. Organisers always see the directory; what this flag adds for them is the role and join date of each member.
    required bool enableMemberDirectory,

    /// Whether a new post starts signed by the team rather than by its author. Omitted: left as it is (on for a new team).
    bool? postsAsTeamByDefault,

    /// Team location coordinates [longitude, latitude]
    TeamRequestGeometry? geometry,

    /// The team's IANA zone (Europe/Paris): the one its rides, trips and posts fall back on when no place locates them. Validated against the JDK's timezone database, else 400 INVALID_TIMEZONE. Omitted: Europe/Paris on a creation, left as it is on an update. Changing it keeps the wall time of the upcoming rides, trips and posts that no place locates.
    String? timezone,

    /// Whether anyone of the domain may join the team freely. Only meaningful for a public or unlisted team. Omitted: true on a creation, left as it is on an update.
    bool? joinable,

    /// Default start place ID (TSID), a place of this team, else 404. Prefilled on a new ride. Null: none (on an update, clears it). Ignored on a creation.
    String? defaultStartPlaceId,

    /// Default end place ID (TSID), a place of this team, else 404. Prefilled on a new ride. Null: none (on an update, clears it). Ignored on a creation.
    String? defaultEndPlaceId,

    /// Whether ride groups carry a maximum size (GroupRequest.maxParticipants). Off: the size is hidden from every DTO, ignored on write (the stored values are kept) and never enforced. Omitted: true on a creation, left as it is on an update.
    bool? enableGroupCapacity,

    /// Whether a ride group may have a capitaine (GroupRequest.leaderId, RideGroupDto.leader). Off: hidden, ignored on write (the stored values are kept), the capitaine is not notified. Omitted: true on a creation, left as it is on an update.
    bool? enableGroupLeader,

    /// The team's meeting place, read on a creation only (ignored on an update). Creates a place of the team, usable as start and end, located at `geometry` of this request (without a position when it is absent), and sets it as the default start and end place. Null: no place is created.
    TeamMeetingPlaceRequest? meetingPlace,

    /// Whether captains and organizers may tell, after a ride, who came and how it went. Off: the texts already written are hidden but kept. Omitted: true on a creation, left as it is on an update. Since 23.5.0
    bool? enableRideStories,

    /// Whether captains and organizers may tick, at the start of a ride, who is there. Off: nothing shows; ticks already made are hidden, and still erased 30 days after the start. Omitted: false on a creation, left as it is on an update. Since 23.6.0
    bool? enableRollCall,
  }) = _TeamRequest;

  factory TeamRequest.fromJson(Map<String, Object?> json) =>
      _$TeamRequestFromJson(json);
}
