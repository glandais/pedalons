// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'ride_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RideDto {

/// Preview of first participants (max 5). Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays.
 List<PublicUserDto> get topParticipants;/// Team
 TeamPublicationDto get team;/// Publication ID (TSID)
 String get id;/// Publication URL slug
 String get slug;/// Publication name
 String get name;/// Publication media
 MediaDto get media;/// The ride's own time, which a group without a time of its own leaves at (RideGroupDto.startAt holds each group's). The first departure may be another: a group can leave before or after. Not the publication date — that is publishAt for a scheduled one.
 String get dateTime;/// IANA zone the ride's times were entered in and read in: its start place's, else the start of the route of its first group (in sort order) that has one, else the team's. dateTime, publishAt, endDateTime and the groups' startAt are rendezvous in this zone.
 String get timezone;/// When the ride is over, computed by the server: the latest of its groups, each one its departure plus its own route's length at its average speed — or plus 3 hours when the group has no speed or no route, and for a ride with no group. What the upcoming and past lists (when=UPCOMING|PAST) and the calendar read.
 String get endDateTime;/// Publication status
 String get status;/// Revision counter of the ride, raised by every save of the ride or of its groups and by a scheduled publication. Sent back as RideRequest.expectedVersion, it makes a stale save fail with 409 RIDE_VERSION_CONFLICT instead of overwriting.
 int get version;/// Whether the ride has left, computed by the server when the response is built: the departure that concerns the caller has passed — their group's startAt when they are registered, else the earliest startAt of the groups, else dateTime. Says nothing of the arrival. Independent of status — a past cancelled ride is both CANCELLED and finished.
 bool get finished;/// Visibility level
 String get visibility;/// Type
 String get type;/// Last edit of the entity's own content: what ?updatedSince= compares with. Counters, weather, thumbnails and the caller's own fields can change without it.
 String get updatedAt;/// Number of participants
 int get participantCount;/// Number of groups
 int get groupCount;/// Ride groups
 List<RideGroupDto> get groups;/// Every group of the ride in sort order, as a card shows it: name, pace, start time and fill (countParticipants against maxParticipants). Filled on list rows too, where groups is empty — a card draws its per-group fill bars without opening the ride. Carries no leader nor participants: those are on groups, in the detail.
 List<RideGroupSummaryDto> get groupSummaries;/// Whether every group of the ride has reached its capacity. False when the ride has no group, or when at least one group has no maxParticipants.
 bool get full;/// The team's RIDE tags the ride carries, sorted by label. Empty when it carries none.
 List<TagDto> get tags;/// Whether the current user is registered in one of this ride's groups. False if anonymous.
 bool get registered;/// Whether the ride is soft-deleted
 bool get deleted;/// What the caller may do with the ride: edit, delete, register, comment, see who rides. allowedVisibilities is only on the detail.
 ContentPermissionsDto get permissions;/// The distance in meters a card shows to the caller, computed by the server: the route of the group they joined when they are registered; otherwise the route every group of the ride rides; otherwise null — groups on different routes and caller not registered, a group without a route, or no group at all. Anonymous and non-member callers get the not-registered answer. Same value on list rows and on the detail; clients show it as is instead of choosing between distance, registeredGroup.distance and the groups'.
 double? get displayDistance;/// The elevation gain in meters a card shows to the caller, from the same route as displayDistance. Null whenever displayDistance is.
 double? get displayElevationGain;/// Start place
 PlaceDetailDto? get startPlace;/// End place
 PlaceDetailDto? get endPlace;/// Surface type, from the same route as distance. Null when no group has a route.
 String? get surfaceType;/// Thumbnail URL (light). Opaque URL: may carry a query string; substitute {size} only.
 String? get thumbnailLightUrl;/// Thumbnail URL (dark). Opaque URL: may carry a query string; substitute {size} only.
 String? get thumbnailDarkUrl;/// The one thumbnail to show when the client does not theme its cards: the light variant if there is one, else the dark one. Saves a compact row from carrying media.assets just to find a picture. Opaque URL: may carry a query string; substitute {size} only.
 String? get thumbnailUrl;/// Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture.
 TrackExtentDto? get thumbnailExtent;/// Total elevation gain in meters, from the same route as distance. Null when no group has a route.
 double? get elevationGain;/// Publication timestamp
 String? get publishAt;/// ID (TSID) of the group the current user joined, null if not registered
 String? get registeredGroupId;/// The group the current user joined, in full — the same object as the matching entry of groups. Null if not registered or anonymous. Set on list rows too, where groups is empty: a client rendering "my next ride" needs no second request for its group. Its leader is the group's own, null when none was designated.
 RideGroupDto? get registeredGroup;/// Creation timestamp
 String? get createdAt;/// Capacity of the whole ride: the sum of its groups' maxParticipants, to render participantCount against it ("12/40"). Null when the ride has no group, or when at least one group has no maxParticipants — the ride then has no overall limit, and is never full. Set on list rows too, where groups is empty.
 int? get maxParticipants;/// Number of comments, replies included. Absent when the caller may not read the comments of this ride — comments are members-only, so an outsider is told nothing, not even zero.
 int? get commentCount;/// Plain-text opening of the markdown body, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the body holds no text. Lets a list row render its two lines without the body being sent at all — see the 'view' parameter.
 String? get excerpt;/// The weather line of a card: the meeting point, over the window from the departure to the estimated arrival of the last group. Absent when there is nothing to show — finished or cancelled ride, no place, forecast not in cache yet; present only with status OK, STALE or NOT_YET_AVAILABLE. The full forecast is getRideWeather.
 RideWeatherSummaryDto? get weather;/// The ride template this ride was created from (RideRequest.templateId at creation), or was attached to since (RideRequest.templateId on an update), so that a ride made again from it carries on the template's numbering. Null for a ride created without one or before this was kept, and once the template is deleted. An update never detaches it.
 String? get templateId;/// Distance in meters of the route of the first group of the ride (in sort order) that has one. Null when no group has a route.
 double? get distance;
/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RideDtoCopyWith<RideDto> get copyWith => _$RideDtoCopyWithImpl<RideDto>(this as RideDto, _$identity);

  /// Serializes this RideDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RideDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RideDto&&const DeepCollectionEquality().equals(other.topParticipants, _this.topParticipants)&&(identical(other.team, _this.team) || other.team == _this.team)&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.slug, _this.slug) || other.slug == _this.slug)&&(identical(other.name, _this.name) || other.name == _this.name)&&(identical(other.media, _this.media) || other.media == _this.media)&&(identical(other.dateTime, _this.dateTime) || other.dateTime == _this.dateTime)&&(identical(other.timezone, _this.timezone) || other.timezone == _this.timezone)&&(identical(other.endDateTime, _this.endDateTime) || other.endDateTime == _this.endDateTime)&&(identical(other.status, _this.status) || other.status == _this.status)&&(identical(other.version, _this.version) || other.version == _this.version)&&(identical(other.finished, _this.finished) || other.finished == _this.finished)&&(identical(other.visibility, _this.visibility) || other.visibility == _this.visibility)&&(identical(other.type, _this.type) || other.type == _this.type)&&(identical(other.updatedAt, _this.updatedAt) || other.updatedAt == _this.updatedAt)&&(identical(other.participantCount, _this.participantCount) || other.participantCount == _this.participantCount)&&(identical(other.groupCount, _this.groupCount) || other.groupCount == _this.groupCount)&&const DeepCollectionEquality().equals(other.groups, _this.groups)&&const DeepCollectionEquality().equals(other.groupSummaries, _this.groupSummaries)&&(identical(other.full, _this.full) || other.full == _this.full)&&const DeepCollectionEquality().equals(other.tags, _this.tags)&&(identical(other.registered, _this.registered) || other.registered == _this.registered)&&(identical(other.deleted, _this.deleted) || other.deleted == _this.deleted)&&(identical(other.permissions, _this.permissions) || other.permissions == _this.permissions)&&(identical(other.displayDistance, _this.displayDistance) || other.displayDistance == _this.displayDistance)&&(identical(other.displayElevationGain, _this.displayElevationGain) || other.displayElevationGain == _this.displayElevationGain)&&(identical(other.startPlace, _this.startPlace) || other.startPlace == _this.startPlace)&&(identical(other.endPlace, _this.endPlace) || other.endPlace == _this.endPlace)&&(identical(other.surfaceType, _this.surfaceType) || other.surfaceType == _this.surfaceType)&&(identical(other.thumbnailLightUrl, _this.thumbnailLightUrl) || other.thumbnailLightUrl == _this.thumbnailLightUrl)&&(identical(other.thumbnailDarkUrl, _this.thumbnailDarkUrl) || other.thumbnailDarkUrl == _this.thumbnailDarkUrl)&&(identical(other.thumbnailUrl, _this.thumbnailUrl) || other.thumbnailUrl == _this.thumbnailUrl)&&(identical(other.thumbnailExtent, _this.thumbnailExtent) || other.thumbnailExtent == _this.thumbnailExtent)&&(identical(other.elevationGain, _this.elevationGain) || other.elevationGain == _this.elevationGain)&&(identical(other.publishAt, _this.publishAt) || other.publishAt == _this.publishAt)&&(identical(other.registeredGroupId, _this.registeredGroupId) || other.registeredGroupId == _this.registeredGroupId)&&(identical(other.registeredGroup, _this.registeredGroup) || other.registeredGroup == _this.registeredGroup)&&(identical(other.createdAt, _this.createdAt) || other.createdAt == _this.createdAt)&&(identical(other.maxParticipants, _this.maxParticipants) || other.maxParticipants == _this.maxParticipants)&&(identical(other.commentCount, _this.commentCount) || other.commentCount == _this.commentCount)&&(identical(other.excerpt, _this.excerpt) || other.excerpt == _this.excerpt)&&(identical(other.weather, _this.weather) || other.weather == _this.weather)&&(identical(other.templateId, _this.templateId) || other.templateId == _this.templateId)&&(identical(other.distance, _this.distance) || other.distance == _this.distance));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RideDto;
  return Object.hashAll([runtimeType,const DeepCollectionEquality().hash(_this.topParticipants),_this.team,_this.id,_this.slug,_this.name,_this.media,_this.dateTime,_this.timezone,_this.endDateTime,_this.status,_this.version,_this.finished,_this.visibility,_this.type,_this.updatedAt,_this.participantCount,_this.groupCount,const DeepCollectionEquality().hash(_this.groups),const DeepCollectionEquality().hash(_this.groupSummaries),_this.full,const DeepCollectionEquality().hash(_this.tags),_this.registered,_this.deleted,_this.permissions,_this.displayDistance,_this.displayElevationGain,_this.startPlace,_this.endPlace,_this.surfaceType,_this.thumbnailLightUrl,_this.thumbnailDarkUrl,_this.thumbnailUrl,_this.thumbnailExtent,_this.elevationGain,_this.publishAt,_this.registeredGroupId,_this.registeredGroup,_this.createdAt,_this.maxParticipants,_this.commentCount,_this.excerpt,_this.weather,_this.templateId,_this.distance]);
}

@override
String toString() {
  final _this = this as RideDto;
  return 'RideDto(topParticipants: ${_this.topParticipants}, team: ${_this.team}, id: ${_this.id}, slug: ${_this.slug}, name: ${_this.name}, media: ${_this.media}, dateTime: ${_this.dateTime}, timezone: ${_this.timezone}, endDateTime: ${_this.endDateTime}, status: ${_this.status}, version: ${_this.version}, finished: ${_this.finished}, visibility: ${_this.visibility}, type: ${_this.type}, updatedAt: ${_this.updatedAt}, participantCount: ${_this.participantCount}, groupCount: ${_this.groupCount}, groups: ${_this.groups}, groupSummaries: ${_this.groupSummaries}, full: ${_this.full}, tags: ${_this.tags}, registered: ${_this.registered}, deleted: ${_this.deleted}, permissions: ${_this.permissions}, displayDistance: ${_this.displayDistance}, displayElevationGain: ${_this.displayElevationGain}, startPlace: ${_this.startPlace}, endPlace: ${_this.endPlace}, surfaceType: ${_this.surfaceType}, thumbnailLightUrl: ${_this.thumbnailLightUrl}, thumbnailDarkUrl: ${_this.thumbnailDarkUrl}, thumbnailUrl: ${_this.thumbnailUrl}, thumbnailExtent: ${_this.thumbnailExtent}, elevationGain: ${_this.elevationGain}, publishAt: ${_this.publishAt}, registeredGroupId: ${_this.registeredGroupId}, registeredGroup: ${_this.registeredGroup}, createdAt: ${_this.createdAt}, maxParticipants: ${_this.maxParticipants}, commentCount: ${_this.commentCount}, excerpt: ${_this.excerpt}, weather: ${_this.weather}, templateId: ${_this.templateId}, distance: ${_this.distance})';
}


}

/// @nodoc
abstract mixin class $RideDtoCopyWith<$Res>  {
  factory $RideDtoCopyWith(RideDto value, $Res Function(RideDto) _then) = _$RideDtoCopyWithImpl;
@useResult
$Res call({
 List<PublicUserDto> topParticipants, TeamPublicationDto team, String id, String slug, String name, MediaDto media, String dateTime, String timezone, String endDateTime, String status, int version, bool finished, String visibility, String type, String updatedAt, int participantCount, int groupCount, List<RideGroupDto> groups, List<RideGroupSummaryDto> groupSummaries, bool full, List<TagDto> tags, bool registered, bool deleted, ContentPermissionsDto permissions, double? displayDistance, double? displayElevationGain, PlaceDetailDto? startPlace, PlaceDetailDto? endPlace, String? surfaceType, String? thumbnailLightUrl, String? thumbnailDarkUrl, String? thumbnailUrl, TrackExtentDto? thumbnailExtent, double? elevationGain, String? publishAt, String? registeredGroupId, RideGroupDto? registeredGroup, String? createdAt, int? maxParticipants, int? commentCount, String? excerpt, RideWeatherSummaryDto? weather, String? templateId, double? distance
});


$TeamPublicationDtoCopyWith<$Res> get team;$MediaDtoCopyWith<$Res> get media;$ContentPermissionsDtoCopyWith<$Res> get permissions;$PlaceDetailDtoCopyWith<$Res>? get startPlace;$PlaceDetailDtoCopyWith<$Res>? get endPlace;$TrackExtentDtoCopyWith<$Res>? get thumbnailExtent;$RideGroupDtoCopyWith<$Res>? get registeredGroup;$RideWeatherSummaryDtoCopyWith<$Res>? get weather;

}
/// @nodoc
class _$RideDtoCopyWithImpl<$Res>
    implements $RideDtoCopyWith<$Res> {
  _$RideDtoCopyWithImpl(this._self, this._then);

  final RideDto _self;
  final $Res Function(RideDto) _then;

/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? topParticipants = null,Object? team = null,Object? id = null,Object? slug = null,Object? name = null,Object? media = null,Object? dateTime = null,Object? timezone = null,Object? endDateTime = null,Object? status = null,Object? version = null,Object? finished = null,Object? visibility = null,Object? type = null,Object? updatedAt = null,Object? participantCount = null,Object? groupCount = null,Object? groups = null,Object? groupSummaries = null,Object? full = null,Object? tags = null,Object? registered = null,Object? deleted = null,Object? permissions = null,Object? displayDistance = freezed,Object? displayElevationGain = freezed,Object? startPlace = freezed,Object? endPlace = freezed,Object? surfaceType = freezed,Object? thumbnailLightUrl = freezed,Object? thumbnailDarkUrl = freezed,Object? thumbnailUrl = freezed,Object? thumbnailExtent = freezed,Object? elevationGain = freezed,Object? publishAt = freezed,Object? registeredGroupId = freezed,Object? registeredGroup = freezed,Object? createdAt = freezed,Object? maxParticipants = freezed,Object? commentCount = freezed,Object? excerpt = freezed,Object? weather = freezed,Object? templateId = freezed,Object? distance = freezed,}) {
  return _then(RideDto(
topParticipants: null == topParticipants ? _self.topParticipants : topParticipants // ignore: cast_nullable_to_non_nullable
as List<PublicUserDto>,team: null == team ? _self.team : team // ignore: cast_nullable_to_non_nullable
as TeamPublicationDto,id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,slug: null == slug ? _self.slug : slug // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,media: null == media ? _self.media : media // ignore: cast_nullable_to_non_nullable
as MediaDto,dateTime: null == dateTime ? _self.dateTime : dateTime // ignore: cast_nullable_to_non_nullable
as String,timezone: null == timezone ? _self.timezone : timezone // ignore: cast_nullable_to_non_nullable
as String,endDateTime: null == endDateTime ? _self.endDateTime : endDateTime // ignore: cast_nullable_to_non_nullable
as String,status: null == status ? _self.status : status // ignore: cast_nullable_to_non_nullable
as String,version: null == version ? _self.version : version // ignore: cast_nullable_to_non_nullable
as int,finished: null == finished ? _self.finished : finished // ignore: cast_nullable_to_non_nullable
as bool,visibility: null == visibility ? _self.visibility : visibility // ignore: cast_nullable_to_non_nullable
as String,type: null == type ? _self.type : type // ignore: cast_nullable_to_non_nullable
as String,updatedAt: null == updatedAt ? _self.updatedAt : updatedAt // ignore: cast_nullable_to_non_nullable
as String,participantCount: null == participantCount ? _self.participantCount : participantCount // ignore: cast_nullable_to_non_nullable
as int,groupCount: null == groupCount ? _self.groupCount : groupCount // ignore: cast_nullable_to_non_nullable
as int,groups: null == groups ? _self.groups : groups // ignore: cast_nullable_to_non_nullable
as List<RideGroupDto>,groupSummaries: null == groupSummaries ? _self.groupSummaries : groupSummaries // ignore: cast_nullable_to_non_nullable
as List<RideGroupSummaryDto>,full: null == full ? _self.full : full // ignore: cast_nullable_to_non_nullable
as bool,tags: null == tags ? _self.tags : tags // ignore: cast_nullable_to_non_nullable
as List<TagDto>,registered: null == registered ? _self.registered : registered // ignore: cast_nullable_to_non_nullable
as bool,deleted: null == deleted ? _self.deleted : deleted // ignore: cast_nullable_to_non_nullable
as bool,permissions: null == permissions ? _self.permissions : permissions // ignore: cast_nullable_to_non_nullable
as ContentPermissionsDto,displayDistance: freezed == displayDistance ? _self.displayDistance : displayDistance // ignore: cast_nullable_to_non_nullable
as double?,displayElevationGain: freezed == displayElevationGain ? _self.displayElevationGain : displayElevationGain // ignore: cast_nullable_to_non_nullable
as double?,startPlace: freezed == startPlace ? _self.startPlace : startPlace // ignore: cast_nullable_to_non_nullable
as PlaceDetailDto?,endPlace: freezed == endPlace ? _self.endPlace : endPlace // ignore: cast_nullable_to_non_nullable
as PlaceDetailDto?,surfaceType: freezed == surfaceType ? _self.surfaceType : surfaceType // ignore: cast_nullable_to_non_nullable
as String?,thumbnailLightUrl: freezed == thumbnailLightUrl ? _self.thumbnailLightUrl : thumbnailLightUrl // ignore: cast_nullable_to_non_nullable
as String?,thumbnailDarkUrl: freezed == thumbnailDarkUrl ? _self.thumbnailDarkUrl : thumbnailDarkUrl // ignore: cast_nullable_to_non_nullable
as String?,thumbnailUrl: freezed == thumbnailUrl ? _self.thumbnailUrl : thumbnailUrl // ignore: cast_nullable_to_non_nullable
as String?,thumbnailExtent: freezed == thumbnailExtent ? _self.thumbnailExtent : thumbnailExtent // ignore: cast_nullable_to_non_nullable
as TrackExtentDto?,elevationGain: freezed == elevationGain ? _self.elevationGain : elevationGain // ignore: cast_nullable_to_non_nullable
as double?,publishAt: freezed == publishAt ? _self.publishAt : publishAt // ignore: cast_nullable_to_non_nullable
as String?,registeredGroupId: freezed == registeredGroupId ? _self.registeredGroupId : registeredGroupId // ignore: cast_nullable_to_non_nullable
as String?,registeredGroup: freezed == registeredGroup ? _self.registeredGroup : registeredGroup // ignore: cast_nullable_to_non_nullable
as RideGroupDto?,createdAt: freezed == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String?,maxParticipants: freezed == maxParticipants ? _self.maxParticipants : maxParticipants // ignore: cast_nullable_to_non_nullable
as int?,commentCount: freezed == commentCount ? _self.commentCount : commentCount // ignore: cast_nullable_to_non_nullable
as int?,excerpt: freezed == excerpt ? _self.excerpt : excerpt // ignore: cast_nullable_to_non_nullable
as String?,weather: freezed == weather ? _self.weather : weather // ignore: cast_nullable_to_non_nullable
as RideWeatherSummaryDto?,templateId: freezed == templateId ? _self.templateId : templateId // ignore: cast_nullable_to_non_nullable
as String?,distance: freezed == distance ? _self.distance : distance // ignore: cast_nullable_to_non_nullable
as double?,
  ));
}
/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TeamPublicationDtoCopyWith<$Res> get team {
  
  return $TeamPublicationDtoCopyWith<$Res>(_self.team, (value) {
    return _then(_self.copyWith(team: value));
  });
}/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$MediaDtoCopyWith<$Res> get media {
  
  return $MediaDtoCopyWith<$Res>(_self.media, (value) {
    return _then(_self.copyWith(media: value));
  });
}/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ContentPermissionsDtoCopyWith<$Res> get permissions {
  
  return $ContentPermissionsDtoCopyWith<$Res>(_self.permissions, (value) {
    return _then(_self.copyWith(permissions: value));
  });
}/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$PlaceDetailDtoCopyWith<$Res>? get startPlace {
    if (_self.startPlace == null) {
    return null;
  }

  return $PlaceDetailDtoCopyWith<$Res>(_self.startPlace!, (value) {
    return _then(_self.copyWith(startPlace: value));
  });
}/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$PlaceDetailDtoCopyWith<$Res>? get endPlace {
    if (_self.endPlace == null) {
    return null;
  }

  return $PlaceDetailDtoCopyWith<$Res>(_self.endPlace!, (value) {
    return _then(_self.copyWith(endPlace: value));
  });
}/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TrackExtentDtoCopyWith<$Res>? get thumbnailExtent {
    if (_self.thumbnailExtent == null) {
    return null;
  }

  return $TrackExtentDtoCopyWith<$Res>(_self.thumbnailExtent!, (value) {
    return _then(_self.copyWith(thumbnailExtent: value));
  });
}/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RideGroupDtoCopyWith<$Res>? get registeredGroup {
    if (_self.registeredGroup == null) {
    return null;
  }

  return $RideGroupDtoCopyWith<$Res>(_self.registeredGroup!, (value) {
    return _then(_self.copyWith(registeredGroup: value));
  });
}/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RideWeatherSummaryDtoCopyWith<$Res>? get weather {
    if (_self.weather == null) {
    return null;
  }

  return $RideWeatherSummaryDtoCopyWith<$Res>(_self.weather!, (value) {
    return _then(_self.copyWith(weather: value));
  });
}
}


/// Adds pattern-matching-related methods to [RideDto].
extension RideDtoPatterns on RideDto {
/// A variant of `map` that fallback to returning `orElse`.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case _:
///     return orElse();
/// }
/// ```

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RideDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RideDto() when $default != null:
return $default(_that);case _:
  return orElse();

}
}
/// A `switch`-like method, using callbacks.
///
/// Callbacks receives the raw object, upcasted.
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case final Subclass2 value:
///     return ...;
/// }
/// ```

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RideDto value)  $default,){
final _that = this;
switch (_that) {
case _RideDto():
return $default(_that);case _:
  throw StateError('Unexpected subclass');

}
}
/// A variant of `map` that fallback to returning `null`.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case _:
///     return null;
/// }
/// ```

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RideDto value)?  $default,){
final _that = this;
switch (_that) {
case _RideDto() when $default != null:
return $default(_that);case _:
  return null;

}
}
/// A variant of `when` that fallback to an `orElse` callback.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case _:
///     return orElse();
/// }
/// ```

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( List<PublicUserDto> topParticipants,  TeamPublicationDto team,  String id,  String slug,  String name,  MediaDto media,  String dateTime,  String timezone,  String endDateTime,  String status,  int version,  bool finished,  String visibility,  String type,  String updatedAt,  int participantCount,  int groupCount,  List<RideGroupDto> groups,  List<RideGroupSummaryDto> groupSummaries,  bool full,  List<TagDto> tags,  bool registered,  bool deleted,  ContentPermissionsDto permissions,  double? displayDistance,  double? displayElevationGain,  PlaceDetailDto? startPlace,  PlaceDetailDto? endPlace,  String? surfaceType,  String? thumbnailLightUrl,  String? thumbnailDarkUrl,  String? thumbnailUrl,  TrackExtentDto? thumbnailExtent,  double? elevationGain,  String? publishAt,  String? registeredGroupId,  RideGroupDto? registeredGroup,  String? createdAt,  int? maxParticipants,  int? commentCount,  String? excerpt,  RideWeatherSummaryDto? weather,  String? templateId,  double? distance)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RideDto() when $default != null:
return $default(_that.topParticipants,_that.team,_that.id,_that.slug,_that.name,_that.media,_that.dateTime,_that.timezone,_that.endDateTime,_that.status,_that.version,_that.finished,_that.visibility,_that.type,_that.updatedAt,_that.participantCount,_that.groupCount,_that.groups,_that.groupSummaries,_that.full,_that.tags,_that.registered,_that.deleted,_that.permissions,_that.displayDistance,_that.displayElevationGain,_that.startPlace,_that.endPlace,_that.surfaceType,_that.thumbnailLightUrl,_that.thumbnailDarkUrl,_that.thumbnailUrl,_that.thumbnailExtent,_that.elevationGain,_that.publishAt,_that.registeredGroupId,_that.registeredGroup,_that.createdAt,_that.maxParticipants,_that.commentCount,_that.excerpt,_that.weather,_that.templateId,_that.distance);case _:
  return orElse();

}
}
/// A `switch`-like method, using callbacks.
///
/// As opposed to `map`, this offers destructuring.
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case Subclass2(:final field2):
///     return ...;
/// }
/// ```

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( List<PublicUserDto> topParticipants,  TeamPublicationDto team,  String id,  String slug,  String name,  MediaDto media,  String dateTime,  String timezone,  String endDateTime,  String status,  int version,  bool finished,  String visibility,  String type,  String updatedAt,  int participantCount,  int groupCount,  List<RideGroupDto> groups,  List<RideGroupSummaryDto> groupSummaries,  bool full,  List<TagDto> tags,  bool registered,  bool deleted,  ContentPermissionsDto permissions,  double? displayDistance,  double? displayElevationGain,  PlaceDetailDto? startPlace,  PlaceDetailDto? endPlace,  String? surfaceType,  String? thumbnailLightUrl,  String? thumbnailDarkUrl,  String? thumbnailUrl,  TrackExtentDto? thumbnailExtent,  double? elevationGain,  String? publishAt,  String? registeredGroupId,  RideGroupDto? registeredGroup,  String? createdAt,  int? maxParticipants,  int? commentCount,  String? excerpt,  RideWeatherSummaryDto? weather,  String? templateId,  double? distance)  $default,) {final _that = this;
switch (_that) {
case _RideDto():
return $default(_that.topParticipants,_that.team,_that.id,_that.slug,_that.name,_that.media,_that.dateTime,_that.timezone,_that.endDateTime,_that.status,_that.version,_that.finished,_that.visibility,_that.type,_that.updatedAt,_that.participantCount,_that.groupCount,_that.groups,_that.groupSummaries,_that.full,_that.tags,_that.registered,_that.deleted,_that.permissions,_that.displayDistance,_that.displayElevationGain,_that.startPlace,_that.endPlace,_that.surfaceType,_that.thumbnailLightUrl,_that.thumbnailDarkUrl,_that.thumbnailUrl,_that.thumbnailExtent,_that.elevationGain,_that.publishAt,_that.registeredGroupId,_that.registeredGroup,_that.createdAt,_that.maxParticipants,_that.commentCount,_that.excerpt,_that.weather,_that.templateId,_that.distance);case _:
  throw StateError('Unexpected subclass');

}
}
/// A variant of `when` that fallback to returning `null`
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case _:
///     return null;
/// }
/// ```

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( List<PublicUserDto> topParticipants,  TeamPublicationDto team,  String id,  String slug,  String name,  MediaDto media,  String dateTime,  String timezone,  String endDateTime,  String status,  int version,  bool finished,  String visibility,  String type,  String updatedAt,  int participantCount,  int groupCount,  List<RideGroupDto> groups,  List<RideGroupSummaryDto> groupSummaries,  bool full,  List<TagDto> tags,  bool registered,  bool deleted,  ContentPermissionsDto permissions,  double? displayDistance,  double? displayElevationGain,  PlaceDetailDto? startPlace,  PlaceDetailDto? endPlace,  String? surfaceType,  String? thumbnailLightUrl,  String? thumbnailDarkUrl,  String? thumbnailUrl,  TrackExtentDto? thumbnailExtent,  double? elevationGain,  String? publishAt,  String? registeredGroupId,  RideGroupDto? registeredGroup,  String? createdAt,  int? maxParticipants,  int? commentCount,  String? excerpt,  RideWeatherSummaryDto? weather,  String? templateId,  double? distance)?  $default,) {final _that = this;
switch (_that) {
case _RideDto() when $default != null:
return $default(_that.topParticipants,_that.team,_that.id,_that.slug,_that.name,_that.media,_that.dateTime,_that.timezone,_that.endDateTime,_that.status,_that.version,_that.finished,_that.visibility,_that.type,_that.updatedAt,_that.participantCount,_that.groupCount,_that.groups,_that.groupSummaries,_that.full,_that.tags,_that.registered,_that.deleted,_that.permissions,_that.displayDistance,_that.displayElevationGain,_that.startPlace,_that.endPlace,_that.surfaceType,_that.thumbnailLightUrl,_that.thumbnailDarkUrl,_that.thumbnailUrl,_that.thumbnailExtent,_that.elevationGain,_that.publishAt,_that.registeredGroupId,_that.registeredGroup,_that.createdAt,_that.maxParticipants,_that.commentCount,_that.excerpt,_that.weather,_that.templateId,_that.distance);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RideDto implements RideDto {
  const _RideDto({required  List<PublicUserDto> topParticipants, required this.team, required this.id, required this.slug, required this.name, required this.media, required this.dateTime, required this.timezone, required this.endDateTime, required this.status, required this.version, required this.finished, required this.visibility, required this.type, required this.updatedAt, required this.participantCount, required this.groupCount, required  List<RideGroupDto> groups, required  List<RideGroupSummaryDto> groupSummaries, required this.full, required  List<TagDto> tags, required this.registered, required this.deleted, required this.permissions, this.displayDistance, this.displayElevationGain, this.startPlace, this.endPlace, this.surfaceType, this.thumbnailLightUrl, this.thumbnailDarkUrl, this.thumbnailUrl, this.thumbnailExtent, this.elevationGain, this.publishAt, this.registeredGroupId, this.registeredGroup, this.createdAt, this.maxParticipants, this.commentCount, this.excerpt, this.weather, this.templateId, this.distance}): _topParticipants = topParticipants,_groups = groups,_groupSummaries = groupSummaries,_tags = tags;
  factory _RideDto.fromJson(Map<String, dynamic> json) => _$RideDtoFromJson(json);

/// Preview of first participants (max 5). Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays.
 final  List<PublicUserDto> _topParticipants;
/// Preview of first participants (max 5). Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays.
@override List<PublicUserDto> get topParticipants {
  if (_topParticipants is EqualUnmodifiableListView) return _topParticipants;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_topParticipants);
}

/// Team
@override final  TeamPublicationDto team;
/// Publication ID (TSID)
@override final  String id;
/// Publication URL slug
@override final  String slug;
/// Publication name
@override final  String name;
/// Publication media
@override final  MediaDto media;
/// The ride's own time, which a group without a time of its own leaves at (RideGroupDto.startAt holds each group's). The first departure may be another: a group can leave before or after. Not the publication date — that is publishAt for a scheduled one.
@override final  String dateTime;
/// IANA zone the ride's times were entered in and read in: its start place's, else the start of the route of its first group (in sort order) that has one, else the team's. dateTime, publishAt, endDateTime and the groups' startAt are rendezvous in this zone.
@override final  String timezone;
/// When the ride is over, computed by the server: the latest of its groups, each one its departure plus its own route's length at its average speed — or plus 3 hours when the group has no speed or no route, and for a ride with no group. What the upcoming and past lists (when=UPCOMING|PAST) and the calendar read.
@override final  String endDateTime;
/// Publication status
@override final  String status;
/// Revision counter of the ride, raised by every save of the ride or of its groups and by a scheduled publication. Sent back as RideRequest.expectedVersion, it makes a stale save fail with 409 RIDE_VERSION_CONFLICT instead of overwriting.
@override final  int version;
/// Whether the ride has left, computed by the server when the response is built: the departure that concerns the caller has passed — their group's startAt when they are registered, else the earliest startAt of the groups, else dateTime. Says nothing of the arrival. Independent of status — a past cancelled ride is both CANCELLED and finished.
@override final  bool finished;
/// Visibility level
@override final  String visibility;
/// Type
@override final  String type;
/// Last edit of the entity's own content: what ?updatedSince= compares with. Counters, weather, thumbnails and the caller's own fields can change without it.
@override final  String updatedAt;
/// Number of participants
@override final  int participantCount;
/// Number of groups
@override final  int groupCount;
/// Ride groups
 final  List<RideGroupDto> _groups;
/// Ride groups
@override List<RideGroupDto> get groups {
  if (_groups is EqualUnmodifiableListView) return _groups;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_groups);
}

/// Every group of the ride in sort order, as a card shows it: name, pace, start time and fill (countParticipants against maxParticipants). Filled on list rows too, where groups is empty — a card draws its per-group fill bars without opening the ride. Carries no leader nor participants: those are on groups, in the detail.
 final  List<RideGroupSummaryDto> _groupSummaries;
/// Every group of the ride in sort order, as a card shows it: name, pace, start time and fill (countParticipants against maxParticipants). Filled on list rows too, where groups is empty — a card draws its per-group fill bars without opening the ride. Carries no leader nor participants: those are on groups, in the detail.
@override List<RideGroupSummaryDto> get groupSummaries {
  if (_groupSummaries is EqualUnmodifiableListView) return _groupSummaries;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_groupSummaries);
}

/// Whether every group of the ride has reached its capacity. False when the ride has no group, or when at least one group has no maxParticipants.
@override final  bool full;
/// The team's RIDE tags the ride carries, sorted by label. Empty when it carries none.
 final  List<TagDto> _tags;
/// The team's RIDE tags the ride carries, sorted by label. Empty when it carries none.
@override List<TagDto> get tags {
  if (_tags is EqualUnmodifiableListView) return _tags;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_tags);
}

/// Whether the current user is registered in one of this ride's groups. False if anonymous.
@override final  bool registered;
/// Whether the ride is soft-deleted
@override final  bool deleted;
/// What the caller may do with the ride: edit, delete, register, comment, see who rides. allowedVisibilities is only on the detail.
@override final  ContentPermissionsDto permissions;
/// The distance in meters a card shows to the caller, computed by the server: the route of the group they joined when they are registered; otherwise the route every group of the ride rides; otherwise null — groups on different routes and caller not registered, a group without a route, or no group at all. Anonymous and non-member callers get the not-registered answer. Same value on list rows and on the detail; clients show it as is instead of choosing between distance, registeredGroup.distance and the groups'.
@override final  double? displayDistance;
/// The elevation gain in meters a card shows to the caller, from the same route as displayDistance. Null whenever displayDistance is.
@override final  double? displayElevationGain;
/// Start place
@override final  PlaceDetailDto? startPlace;
/// End place
@override final  PlaceDetailDto? endPlace;
/// Surface type, from the same route as distance. Null when no group has a route.
@override final  String? surfaceType;
/// Thumbnail URL (light). Opaque URL: may carry a query string; substitute {size} only.
@override final  String? thumbnailLightUrl;
/// Thumbnail URL (dark). Opaque URL: may carry a query string; substitute {size} only.
@override final  String? thumbnailDarkUrl;
/// The one thumbnail to show when the client does not theme its cards: the light variant if there is one, else the dark one. Saves a compact row from carrying media.assets just to find a picture. Opaque URL: may carry a query string; substitute {size} only.
@override final  String? thumbnailUrl;
/// Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture.
@override final  TrackExtentDto? thumbnailExtent;
/// Total elevation gain in meters, from the same route as distance. Null when no group has a route.
@override final  double? elevationGain;
/// Publication timestamp
@override final  String? publishAt;
/// ID (TSID) of the group the current user joined, null if not registered
@override final  String? registeredGroupId;
/// The group the current user joined, in full — the same object as the matching entry of groups. Null if not registered or anonymous. Set on list rows too, where groups is empty: a client rendering "my next ride" needs no second request for its group. Its leader is the group's own, null when none was designated.
@override final  RideGroupDto? registeredGroup;
/// Creation timestamp
@override final  String? createdAt;
/// Capacity of the whole ride: the sum of its groups' maxParticipants, to render participantCount against it ("12/40"). Null when the ride has no group, or when at least one group has no maxParticipants — the ride then has no overall limit, and is never full. Set on list rows too, where groups is empty.
@override final  int? maxParticipants;
/// Number of comments, replies included. Absent when the caller may not read the comments of this ride — comments are members-only, so an outsider is told nothing, not even zero.
@override final  int? commentCount;
/// Plain-text opening of the markdown body, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the body holds no text. Lets a list row render its two lines without the body being sent at all — see the 'view' parameter.
@override final  String? excerpt;
/// The weather line of a card: the meeting point, over the window from the departure to the estimated arrival of the last group. Absent when there is nothing to show — finished or cancelled ride, no place, forecast not in cache yet; present only with status OK, STALE or NOT_YET_AVAILABLE. The full forecast is getRideWeather.
@override final  RideWeatherSummaryDto? weather;
/// The ride template this ride was created from (RideRequest.templateId at creation), or was attached to since (RideRequest.templateId on an update), so that a ride made again from it carries on the template's numbering. Null for a ride created without one or before this was kept, and once the template is deleted. An update never detaches it.
@override final  String? templateId;
/// Distance in meters of the route of the first group of the ride (in sort order) that has one. Null when no group has a route.
@override final  double? distance;

/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RideDtoCopyWith<_RideDto> get copyWith => __$RideDtoCopyWithImpl<_RideDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RideDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RideDto&&const DeepCollectionEquality().equals(other.topParticipants, _topParticipants)&&(identical(other.team, team) || other.team == team)&&(identical(other.id, id) || other.id == id)&&(identical(other.slug, slug) || other.slug == slug)&&(identical(other.name, name) || other.name == name)&&(identical(other.media, media) || other.media == media)&&(identical(other.dateTime, dateTime) || other.dateTime == dateTime)&&(identical(other.timezone, timezone) || other.timezone == timezone)&&(identical(other.endDateTime, endDateTime) || other.endDateTime == endDateTime)&&(identical(other.status, status) || other.status == status)&&(identical(other.version, version) || other.version == version)&&(identical(other.finished, finished) || other.finished == finished)&&(identical(other.visibility, visibility) || other.visibility == visibility)&&(identical(other.type, type) || other.type == type)&&(identical(other.updatedAt, updatedAt) || other.updatedAt == updatedAt)&&(identical(other.participantCount, participantCount) || other.participantCount == participantCount)&&(identical(other.groupCount, groupCount) || other.groupCount == groupCount)&&const DeepCollectionEquality().equals(other.groups, _groups)&&const DeepCollectionEquality().equals(other.groupSummaries, _groupSummaries)&&(identical(other.full, full) || other.full == full)&&const DeepCollectionEquality().equals(other.tags, _tags)&&(identical(other.registered, registered) || other.registered == registered)&&(identical(other.deleted, deleted) || other.deleted == deleted)&&(identical(other.permissions, permissions) || other.permissions == permissions)&&(identical(other.displayDistance, displayDistance) || other.displayDistance == displayDistance)&&(identical(other.displayElevationGain, displayElevationGain) || other.displayElevationGain == displayElevationGain)&&(identical(other.startPlace, startPlace) || other.startPlace == startPlace)&&(identical(other.endPlace, endPlace) || other.endPlace == endPlace)&&(identical(other.surfaceType, surfaceType) || other.surfaceType == surfaceType)&&(identical(other.thumbnailLightUrl, thumbnailLightUrl) || other.thumbnailLightUrl == thumbnailLightUrl)&&(identical(other.thumbnailDarkUrl, thumbnailDarkUrl) || other.thumbnailDarkUrl == thumbnailDarkUrl)&&(identical(other.thumbnailUrl, thumbnailUrl) || other.thumbnailUrl == thumbnailUrl)&&(identical(other.thumbnailExtent, thumbnailExtent) || other.thumbnailExtent == thumbnailExtent)&&(identical(other.elevationGain, elevationGain) || other.elevationGain == elevationGain)&&(identical(other.publishAt, publishAt) || other.publishAt == publishAt)&&(identical(other.registeredGroupId, registeredGroupId) || other.registeredGroupId == registeredGroupId)&&(identical(other.registeredGroup, registeredGroup) || other.registeredGroup == registeredGroup)&&(identical(other.createdAt, createdAt) || other.createdAt == createdAt)&&(identical(other.maxParticipants, maxParticipants) || other.maxParticipants == maxParticipants)&&(identical(other.commentCount, commentCount) || other.commentCount == commentCount)&&(identical(other.excerpt, excerpt) || other.excerpt == excerpt)&&(identical(other.weather, weather) || other.weather == weather)&&(identical(other.templateId, templateId) || other.templateId == templateId)&&(identical(other.distance, distance) || other.distance == distance));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hashAll([runtimeType,const DeepCollectionEquality().hash(_topParticipants),team,id,slug,name,media,dateTime,timezone,endDateTime,status,version,finished,visibility,type,updatedAt,participantCount,groupCount,const DeepCollectionEquality().hash(_groups),const DeepCollectionEquality().hash(_groupSummaries),full,const DeepCollectionEquality().hash(_tags),registered,deleted,permissions,displayDistance,displayElevationGain,startPlace,endPlace,surfaceType,thumbnailLightUrl,thumbnailDarkUrl,thumbnailUrl,thumbnailExtent,elevationGain,publishAt,registeredGroupId,registeredGroup,createdAt,maxParticipants,commentCount,excerpt,weather,templateId,distance]);
}

@override
String toString() {
    return 'RideDto(topParticipants: $topParticipants, team: $team, id: $id, slug: $slug, name: $name, media: $media, dateTime: $dateTime, timezone: $timezone, endDateTime: $endDateTime, status: $status, version: $version, finished: $finished, visibility: $visibility, type: $type, updatedAt: $updatedAt, participantCount: $participantCount, groupCount: $groupCount, groups: $groups, groupSummaries: $groupSummaries, full: $full, tags: $tags, registered: $registered, deleted: $deleted, permissions: $permissions, displayDistance: $displayDistance, displayElevationGain: $displayElevationGain, startPlace: $startPlace, endPlace: $endPlace, surfaceType: $surfaceType, thumbnailLightUrl: $thumbnailLightUrl, thumbnailDarkUrl: $thumbnailDarkUrl, thumbnailUrl: $thumbnailUrl, thumbnailExtent: $thumbnailExtent, elevationGain: $elevationGain, publishAt: $publishAt, registeredGroupId: $registeredGroupId, registeredGroup: $registeredGroup, createdAt: $createdAt, maxParticipants: $maxParticipants, commentCount: $commentCount, excerpt: $excerpt, weather: $weather, templateId: $templateId, distance: $distance)';
}


}

/// @nodoc
abstract mixin class _$RideDtoCopyWith<$Res> implements $RideDtoCopyWith<$Res> {
  factory _$RideDtoCopyWith(_RideDto value, $Res Function(_RideDto) _then) = __$RideDtoCopyWithImpl;
@override @useResult
$Res call({
 List<PublicUserDto> topParticipants, TeamPublicationDto team, String id, String slug, String name, MediaDto media, String dateTime, String timezone, String endDateTime, String status, int version, bool finished, String visibility, String type, String updatedAt, int participantCount, int groupCount, List<RideGroupDto> groups, List<RideGroupSummaryDto> groupSummaries, bool full, List<TagDto> tags, bool registered, bool deleted, ContentPermissionsDto permissions, double? displayDistance, double? displayElevationGain, PlaceDetailDto? startPlace, PlaceDetailDto? endPlace, String? surfaceType, String? thumbnailLightUrl, String? thumbnailDarkUrl, String? thumbnailUrl, TrackExtentDto? thumbnailExtent, double? elevationGain, String? publishAt, String? registeredGroupId, RideGroupDto? registeredGroup, String? createdAt, int? maxParticipants, int? commentCount, String? excerpt, RideWeatherSummaryDto? weather, String? templateId, double? distance
});


@override $TeamPublicationDtoCopyWith<$Res> get team;@override $MediaDtoCopyWith<$Res> get media;@override $ContentPermissionsDtoCopyWith<$Res> get permissions;@override $PlaceDetailDtoCopyWith<$Res>? get startPlace;@override $PlaceDetailDtoCopyWith<$Res>? get endPlace;@override $TrackExtentDtoCopyWith<$Res>? get thumbnailExtent;@override $RideGroupDtoCopyWith<$Res>? get registeredGroup;@override $RideWeatherSummaryDtoCopyWith<$Res>? get weather;

}
/// @nodoc
class __$RideDtoCopyWithImpl<$Res>
    implements _$RideDtoCopyWith<$Res> {
  __$RideDtoCopyWithImpl(this._self, this._then);

  final _RideDto _self;
  final $Res Function(_RideDto) _then;

/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? topParticipants = null,Object? team = null,Object? id = null,Object? slug = null,Object? name = null,Object? media = null,Object? dateTime = null,Object? timezone = null,Object? endDateTime = null,Object? status = null,Object? version = null,Object? finished = null,Object? visibility = null,Object? type = null,Object? updatedAt = null,Object? participantCount = null,Object? groupCount = null,Object? groups = null,Object? groupSummaries = null,Object? full = null,Object? tags = null,Object? registered = null,Object? deleted = null,Object? permissions = null,Object? displayDistance = freezed,Object? displayElevationGain = freezed,Object? startPlace = freezed,Object? endPlace = freezed,Object? surfaceType = freezed,Object? thumbnailLightUrl = freezed,Object? thumbnailDarkUrl = freezed,Object? thumbnailUrl = freezed,Object? thumbnailExtent = freezed,Object? elevationGain = freezed,Object? publishAt = freezed,Object? registeredGroupId = freezed,Object? registeredGroup = freezed,Object? createdAt = freezed,Object? maxParticipants = freezed,Object? commentCount = freezed,Object? excerpt = freezed,Object? weather = freezed,Object? templateId = freezed,Object? distance = freezed,}) {
  return _then(_RideDto(
topParticipants: null == topParticipants ? _self._topParticipants : topParticipants // ignore: cast_nullable_to_non_nullable
as List<PublicUserDto>,team: null == team ? _self.team : team // ignore: cast_nullable_to_non_nullable
as TeamPublicationDto,id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,slug: null == slug ? _self.slug : slug // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,media: null == media ? _self.media : media // ignore: cast_nullable_to_non_nullable
as MediaDto,dateTime: null == dateTime ? _self.dateTime : dateTime // ignore: cast_nullable_to_non_nullable
as String,timezone: null == timezone ? _self.timezone : timezone // ignore: cast_nullable_to_non_nullable
as String,endDateTime: null == endDateTime ? _self.endDateTime : endDateTime // ignore: cast_nullable_to_non_nullable
as String,status: null == status ? _self.status : status // ignore: cast_nullable_to_non_nullable
as String,version: null == version ? _self.version : version // ignore: cast_nullable_to_non_nullable
as int,finished: null == finished ? _self.finished : finished // ignore: cast_nullable_to_non_nullable
as bool,visibility: null == visibility ? _self.visibility : visibility // ignore: cast_nullable_to_non_nullable
as String,type: null == type ? _self.type : type // ignore: cast_nullable_to_non_nullable
as String,updatedAt: null == updatedAt ? _self.updatedAt : updatedAt // ignore: cast_nullable_to_non_nullable
as String,participantCount: null == participantCount ? _self.participantCount : participantCount // ignore: cast_nullable_to_non_nullable
as int,groupCount: null == groupCount ? _self.groupCount : groupCount // ignore: cast_nullable_to_non_nullable
as int,groups: null == groups ? _self._groups : groups // ignore: cast_nullable_to_non_nullable
as List<RideGroupDto>,groupSummaries: null == groupSummaries ? _self._groupSummaries : groupSummaries // ignore: cast_nullable_to_non_nullable
as List<RideGroupSummaryDto>,full: null == full ? _self.full : full // ignore: cast_nullable_to_non_nullable
as bool,tags: null == tags ? _self._tags : tags // ignore: cast_nullable_to_non_nullable
as List<TagDto>,registered: null == registered ? _self.registered : registered // ignore: cast_nullable_to_non_nullable
as bool,deleted: null == deleted ? _self.deleted : deleted // ignore: cast_nullable_to_non_nullable
as bool,permissions: null == permissions ? _self.permissions : permissions // ignore: cast_nullable_to_non_nullable
as ContentPermissionsDto,displayDistance: freezed == displayDistance ? _self.displayDistance : displayDistance // ignore: cast_nullable_to_non_nullable
as double?,displayElevationGain: freezed == displayElevationGain ? _self.displayElevationGain : displayElevationGain // ignore: cast_nullable_to_non_nullable
as double?,startPlace: freezed == startPlace ? _self.startPlace : startPlace // ignore: cast_nullable_to_non_nullable
as PlaceDetailDto?,endPlace: freezed == endPlace ? _self.endPlace : endPlace // ignore: cast_nullable_to_non_nullable
as PlaceDetailDto?,surfaceType: freezed == surfaceType ? _self.surfaceType : surfaceType // ignore: cast_nullable_to_non_nullable
as String?,thumbnailLightUrl: freezed == thumbnailLightUrl ? _self.thumbnailLightUrl : thumbnailLightUrl // ignore: cast_nullable_to_non_nullable
as String?,thumbnailDarkUrl: freezed == thumbnailDarkUrl ? _self.thumbnailDarkUrl : thumbnailDarkUrl // ignore: cast_nullable_to_non_nullable
as String?,thumbnailUrl: freezed == thumbnailUrl ? _self.thumbnailUrl : thumbnailUrl // ignore: cast_nullable_to_non_nullable
as String?,thumbnailExtent: freezed == thumbnailExtent ? _self.thumbnailExtent : thumbnailExtent // ignore: cast_nullable_to_non_nullable
as TrackExtentDto?,elevationGain: freezed == elevationGain ? _self.elevationGain : elevationGain // ignore: cast_nullable_to_non_nullable
as double?,publishAt: freezed == publishAt ? _self.publishAt : publishAt // ignore: cast_nullable_to_non_nullable
as String?,registeredGroupId: freezed == registeredGroupId ? _self.registeredGroupId : registeredGroupId // ignore: cast_nullable_to_non_nullable
as String?,registeredGroup: freezed == registeredGroup ? _self.registeredGroup : registeredGroup // ignore: cast_nullable_to_non_nullable
as RideGroupDto?,createdAt: freezed == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String?,maxParticipants: freezed == maxParticipants ? _self.maxParticipants : maxParticipants // ignore: cast_nullable_to_non_nullable
as int?,commentCount: freezed == commentCount ? _self.commentCount : commentCount // ignore: cast_nullable_to_non_nullable
as int?,excerpt: freezed == excerpt ? _self.excerpt : excerpt // ignore: cast_nullable_to_non_nullable
as String?,weather: freezed == weather ? _self.weather : weather // ignore: cast_nullable_to_non_nullable
as RideWeatherSummaryDto?,templateId: freezed == templateId ? _self.templateId : templateId // ignore: cast_nullable_to_non_nullable
as String?,distance: freezed == distance ? _self.distance : distance // ignore: cast_nullable_to_non_nullable
as double?,
  ));
}

/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TeamPublicationDtoCopyWith<$Res> get team {
  
  return $TeamPublicationDtoCopyWith<$Res>(_self.team, (value) {
    return _then(_self.copyWith(team: value));
  });
}/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$MediaDtoCopyWith<$Res> get media {
  
  return $MediaDtoCopyWith<$Res>(_self.media, (value) {
    return _then(_self.copyWith(media: value));
  });
}/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ContentPermissionsDtoCopyWith<$Res> get permissions {
  
  return $ContentPermissionsDtoCopyWith<$Res>(_self.permissions, (value) {
    return _then(_self.copyWith(permissions: value));
  });
}/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$PlaceDetailDtoCopyWith<$Res>? get startPlace {
    if (_self.startPlace == null) {
    return null;
  }

  return $PlaceDetailDtoCopyWith<$Res>(_self.startPlace!, (value) {
    return _then(_self.copyWith(startPlace: value));
  });
}/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$PlaceDetailDtoCopyWith<$Res>? get endPlace {
    if (_self.endPlace == null) {
    return null;
  }

  return $PlaceDetailDtoCopyWith<$Res>(_self.endPlace!, (value) {
    return _then(_self.copyWith(endPlace: value));
  });
}/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TrackExtentDtoCopyWith<$Res>? get thumbnailExtent {
    if (_self.thumbnailExtent == null) {
    return null;
  }

  return $TrackExtentDtoCopyWith<$Res>(_self.thumbnailExtent!, (value) {
    return _then(_self.copyWith(thumbnailExtent: value));
  });
}/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RideGroupDtoCopyWith<$Res>? get registeredGroup {
    if (_self.registeredGroup == null) {
    return null;
  }

  return $RideGroupDtoCopyWith<$Res>(_self.registeredGroup!, (value) {
    return _then(_self.copyWith(registeredGroup: value));
  });
}/// Create a copy of RideDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RideWeatherSummaryDtoCopyWith<$Res>? get weather {
    if (_self.weather == null) {
    return null;
  }

  return $RideWeatherSummaryDtoCopyWith<$Res>(_self.weather!, (value) {
    return _then(_self.copyWith(weather: value));
  });
}
}

// dart format on
