// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'trip_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$TripDto {

/// Revision counter of the trip, raised by every save of the trip or of its stages and by a scheduled publication. Sent back as TripRequest.expectedVersion, it makes a stale save fail with 409 TRIP_VERSION_CONFLICT instead of overwriting.
 int get version;/// Team
 TeamPublicationDto get team;/// Publication ID (TSID)
 String get id;/// Publication URL slug
 String get slug;/// Publication name
 String get name;/// Publication media
 MediaDto get media;/// The team's TRIP tags the trip carries, sorted by label. Empty when it carries none.
 List<TagDto> get tags;/// Trip start date/time
 String get dateTime;/// IANA zone the trip's times were entered in and read in: its first stage's, else its route's, else the team's. dateTime, endDate, endDateTime and publishAt are rendezvous in this zone.
 String get timezone;/// Whether the current user is registered for this trip. False if anonymous.
 bool get registered;/// When the trip is over, computed by the server: the end of its latest stage — its departure plus its route's length at its average speed, or plus 3 hours when the stage has no speed or no route — or dateTime plus 3 hours for a trip with no stage. What the upcoming and past lists (when=UPCOMING|PAST) and the calendar read.
 String get endDateTime;/// Publication status
 String get status;/// Type
 String get type;/// Whether the trip is over, computed by the server when the response is built: its last stage (endDate, or dateTime when there is none) has started. Independent of status — a past cancelled trip is both CANCELLED and finished.
 bool get finished;/// Visibility level
 String get visibility;/// The first participants of the trip (at most 8), earliest registrations first — enough to draw avatars; empty on a list row. participantCount is the total; the whole list is paginated and searched by GET …/trips/{tripSlug}/participants. Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays.
 List<PublicUserDto> get participants;/// Trip stages
 List<TripStageDto> get stages;/// Last edit of the entity's own content: what ?updatedSince= compares with. Counters, weather, thumbnails and the caller's own fields can change without it.
 String get updatedAt;/// What the caller may do with the trip: edit, delete, register, comment, see who goes. allowedVisibilities is only on the detail.
 ContentPermissionsDto get permissions;/// Number of participants
 int get participantCount;/// Whether the trip is soft-deleted
 bool get deleted;/// Number of stages
 int get stageCount;/// Route slug
 String? get routeSlug;/// Creation timestamp
 String? get createdAt;/// Publication timestamp
 String? get publishAt;/// Thumbnail URL (light). Opaque URL: may carry a query string; substitute {size} only.
 String? get thumbnailLightUrl;/// Thumbnail URL (dark). Opaque URL: may carry a query string; substitute {size} only.
 String? get thumbnailDarkUrl;/// The one thumbnail to show when the client does not theme its cards: the light variant if there is one, else the dark one. Saves a compact row from carrying media.assets just to find a picture. Opaque URL: may carry a query string; substitute {size} only.
 String? get thumbnailUrl;/// Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture.
 TrackExtentDto? get thumbnailExtent;/// Elevation gain in metres over every stage that has a route. Null when no stage has one.
 double? get totalElevationGain;/// Date of the last stage — the day the trip ends. Null when the trip has no stage, in which case it lasts a day and dateTime is both ends.
 String? get endDate;/// Number of comments, replies included. Absent when the caller may not read the comments of this trip — comments are members-only, so an outsider is told nothing, not even zero.
 int? get commentCount;/// Plain-text opening of the markdown body, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the body holds no text. Lets a list row render its two lines without the body being sent at all — see the 'view' parameter.
 String? get excerpt;/// The weather line of a list card: that of the trip's next leg — its first stage still to leave, else the trip itself when it has no stage — at the start of its route, over the window from its departure to its estimated arrival. Absent when there is nothing to show — trip finished, draft or cancelled, next stage without a route, forecast not in cache yet — and on the trip's own detail, which reads getTripWeather; present only with status OK, STALE or NOT_YET_AVAILABLE.
 RideWeatherSummaryDto? get weather;/// Distance in metres over every stage that has a route. Null when no stage has one — an unrouted trip has no distance, which is not the same as a distance of zero.
 double? get totalDistance;
/// Create a copy of TripDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$TripDtoCopyWith<TripDto> get copyWith => _$TripDtoCopyWithImpl<TripDto>(this as TripDto, _$identity);

  /// Serializes this TripDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as TripDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is TripDto&&(identical(other.version, _this.version) || other.version == _this.version)&&(identical(other.team, _this.team) || other.team == _this.team)&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.slug, _this.slug) || other.slug == _this.slug)&&(identical(other.name, _this.name) || other.name == _this.name)&&(identical(other.media, _this.media) || other.media == _this.media)&&const DeepCollectionEquality().equals(other.tags, _this.tags)&&(identical(other.dateTime, _this.dateTime) || other.dateTime == _this.dateTime)&&(identical(other.timezone, _this.timezone) || other.timezone == _this.timezone)&&(identical(other.registered, _this.registered) || other.registered == _this.registered)&&(identical(other.endDateTime, _this.endDateTime) || other.endDateTime == _this.endDateTime)&&(identical(other.status, _this.status) || other.status == _this.status)&&(identical(other.type, _this.type) || other.type == _this.type)&&(identical(other.finished, _this.finished) || other.finished == _this.finished)&&(identical(other.visibility, _this.visibility) || other.visibility == _this.visibility)&&const DeepCollectionEquality().equals(other.participants, _this.participants)&&const DeepCollectionEquality().equals(other.stages, _this.stages)&&(identical(other.updatedAt, _this.updatedAt) || other.updatedAt == _this.updatedAt)&&(identical(other.permissions, _this.permissions) || other.permissions == _this.permissions)&&(identical(other.participantCount, _this.participantCount) || other.participantCount == _this.participantCount)&&(identical(other.deleted, _this.deleted) || other.deleted == _this.deleted)&&(identical(other.stageCount, _this.stageCount) || other.stageCount == _this.stageCount)&&(identical(other.routeSlug, _this.routeSlug) || other.routeSlug == _this.routeSlug)&&(identical(other.createdAt, _this.createdAt) || other.createdAt == _this.createdAt)&&(identical(other.publishAt, _this.publishAt) || other.publishAt == _this.publishAt)&&(identical(other.thumbnailLightUrl, _this.thumbnailLightUrl) || other.thumbnailLightUrl == _this.thumbnailLightUrl)&&(identical(other.thumbnailDarkUrl, _this.thumbnailDarkUrl) || other.thumbnailDarkUrl == _this.thumbnailDarkUrl)&&(identical(other.thumbnailUrl, _this.thumbnailUrl) || other.thumbnailUrl == _this.thumbnailUrl)&&(identical(other.thumbnailExtent, _this.thumbnailExtent) || other.thumbnailExtent == _this.thumbnailExtent)&&(identical(other.totalElevationGain, _this.totalElevationGain) || other.totalElevationGain == _this.totalElevationGain)&&(identical(other.endDate, _this.endDate) || other.endDate == _this.endDate)&&(identical(other.commentCount, _this.commentCount) || other.commentCount == _this.commentCount)&&(identical(other.excerpt, _this.excerpt) || other.excerpt == _this.excerpt)&&(identical(other.weather, _this.weather) || other.weather == _this.weather)&&(identical(other.totalDistance, _this.totalDistance) || other.totalDistance == _this.totalDistance));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as TripDto;
  return Object.hashAll([runtimeType,_this.version,_this.team,_this.id,_this.slug,_this.name,_this.media,const DeepCollectionEquality().hash(_this.tags),_this.dateTime,_this.timezone,_this.registered,_this.endDateTime,_this.status,_this.type,_this.finished,_this.visibility,const DeepCollectionEquality().hash(_this.participants),const DeepCollectionEquality().hash(_this.stages),_this.updatedAt,_this.permissions,_this.participantCount,_this.deleted,_this.stageCount,_this.routeSlug,_this.createdAt,_this.publishAt,_this.thumbnailLightUrl,_this.thumbnailDarkUrl,_this.thumbnailUrl,_this.thumbnailExtent,_this.totalElevationGain,_this.endDate,_this.commentCount,_this.excerpt,_this.weather,_this.totalDistance]);
}

@override
String toString() {
  final _this = this as TripDto;
  return 'TripDto(version: ${_this.version}, team: ${_this.team}, id: ${_this.id}, slug: ${_this.slug}, name: ${_this.name}, media: ${_this.media}, tags: ${_this.tags}, dateTime: ${_this.dateTime}, timezone: ${_this.timezone}, registered: ${_this.registered}, endDateTime: ${_this.endDateTime}, status: ${_this.status}, type: ${_this.type}, finished: ${_this.finished}, visibility: ${_this.visibility}, participants: ${_this.participants}, stages: ${_this.stages}, updatedAt: ${_this.updatedAt}, permissions: ${_this.permissions}, participantCount: ${_this.participantCount}, deleted: ${_this.deleted}, stageCount: ${_this.stageCount}, routeSlug: ${_this.routeSlug}, createdAt: ${_this.createdAt}, publishAt: ${_this.publishAt}, thumbnailLightUrl: ${_this.thumbnailLightUrl}, thumbnailDarkUrl: ${_this.thumbnailDarkUrl}, thumbnailUrl: ${_this.thumbnailUrl}, thumbnailExtent: ${_this.thumbnailExtent}, totalElevationGain: ${_this.totalElevationGain}, endDate: ${_this.endDate}, commentCount: ${_this.commentCount}, excerpt: ${_this.excerpt}, weather: ${_this.weather}, totalDistance: ${_this.totalDistance})';
}


}

/// @nodoc
abstract mixin class $TripDtoCopyWith<$Res>  {
  factory $TripDtoCopyWith(TripDto value, $Res Function(TripDto) _then) = _$TripDtoCopyWithImpl;
@useResult
$Res call({
 int version, TeamPublicationDto team, String id, String slug, String name, MediaDto media, List<TagDto> tags, String dateTime, String timezone, bool registered, String endDateTime, String status, String type, bool finished, String visibility, List<PublicUserDto> participants, List<TripStageDto> stages, String updatedAt, ContentPermissionsDto permissions, int participantCount, bool deleted, int stageCount, String? routeSlug, String? createdAt, String? publishAt, String? thumbnailLightUrl, String? thumbnailDarkUrl, String? thumbnailUrl, TrackExtentDto? thumbnailExtent, double? totalElevationGain, String? endDate, int? commentCount, String? excerpt, RideWeatherSummaryDto? weather, double? totalDistance
});


$TeamPublicationDtoCopyWith<$Res> get team;$MediaDtoCopyWith<$Res> get media;$ContentPermissionsDtoCopyWith<$Res> get permissions;$TrackExtentDtoCopyWith<$Res>? get thumbnailExtent;$RideWeatherSummaryDtoCopyWith<$Res>? get weather;

}
/// @nodoc
class _$TripDtoCopyWithImpl<$Res>
    implements $TripDtoCopyWith<$Res> {
  _$TripDtoCopyWithImpl(this._self, this._then);

  final TripDto _self;
  final $Res Function(TripDto) _then;

/// Create a copy of TripDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? version = null,Object? team = null,Object? id = null,Object? slug = null,Object? name = null,Object? media = null,Object? tags = null,Object? dateTime = null,Object? timezone = null,Object? registered = null,Object? endDateTime = null,Object? status = null,Object? type = null,Object? finished = null,Object? visibility = null,Object? participants = null,Object? stages = null,Object? updatedAt = null,Object? permissions = null,Object? participantCount = null,Object? deleted = null,Object? stageCount = null,Object? routeSlug = freezed,Object? createdAt = freezed,Object? publishAt = freezed,Object? thumbnailLightUrl = freezed,Object? thumbnailDarkUrl = freezed,Object? thumbnailUrl = freezed,Object? thumbnailExtent = freezed,Object? totalElevationGain = freezed,Object? endDate = freezed,Object? commentCount = freezed,Object? excerpt = freezed,Object? weather = freezed,Object? totalDistance = freezed,}) {
  return _then(TripDto(
version: null == version ? _self.version : version // ignore: cast_nullable_to_non_nullable
as int,team: null == team ? _self.team : team // ignore: cast_nullable_to_non_nullable
as TeamPublicationDto,id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,slug: null == slug ? _self.slug : slug // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,media: null == media ? _self.media : media // ignore: cast_nullable_to_non_nullable
as MediaDto,tags: null == tags ? _self.tags : tags // ignore: cast_nullable_to_non_nullable
as List<TagDto>,dateTime: null == dateTime ? _self.dateTime : dateTime // ignore: cast_nullable_to_non_nullable
as String,timezone: null == timezone ? _self.timezone : timezone // ignore: cast_nullable_to_non_nullable
as String,registered: null == registered ? _self.registered : registered // ignore: cast_nullable_to_non_nullable
as bool,endDateTime: null == endDateTime ? _self.endDateTime : endDateTime // ignore: cast_nullable_to_non_nullable
as String,status: null == status ? _self.status : status // ignore: cast_nullable_to_non_nullable
as String,type: null == type ? _self.type : type // ignore: cast_nullable_to_non_nullable
as String,finished: null == finished ? _self.finished : finished // ignore: cast_nullable_to_non_nullable
as bool,visibility: null == visibility ? _self.visibility : visibility // ignore: cast_nullable_to_non_nullable
as String,participants: null == participants ? _self.participants : participants // ignore: cast_nullable_to_non_nullable
as List<PublicUserDto>,stages: null == stages ? _self.stages : stages // ignore: cast_nullable_to_non_nullable
as List<TripStageDto>,updatedAt: null == updatedAt ? _self.updatedAt : updatedAt // ignore: cast_nullable_to_non_nullable
as String,permissions: null == permissions ? _self.permissions : permissions // ignore: cast_nullable_to_non_nullable
as ContentPermissionsDto,participantCount: null == participantCount ? _self.participantCount : participantCount // ignore: cast_nullable_to_non_nullable
as int,deleted: null == deleted ? _self.deleted : deleted // ignore: cast_nullable_to_non_nullable
as bool,stageCount: null == stageCount ? _self.stageCount : stageCount // ignore: cast_nullable_to_non_nullable
as int,routeSlug: freezed == routeSlug ? _self.routeSlug : routeSlug // ignore: cast_nullable_to_non_nullable
as String?,createdAt: freezed == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String?,publishAt: freezed == publishAt ? _self.publishAt : publishAt // ignore: cast_nullable_to_non_nullable
as String?,thumbnailLightUrl: freezed == thumbnailLightUrl ? _self.thumbnailLightUrl : thumbnailLightUrl // ignore: cast_nullable_to_non_nullable
as String?,thumbnailDarkUrl: freezed == thumbnailDarkUrl ? _self.thumbnailDarkUrl : thumbnailDarkUrl // ignore: cast_nullable_to_non_nullable
as String?,thumbnailUrl: freezed == thumbnailUrl ? _self.thumbnailUrl : thumbnailUrl // ignore: cast_nullable_to_non_nullable
as String?,thumbnailExtent: freezed == thumbnailExtent ? _self.thumbnailExtent : thumbnailExtent // ignore: cast_nullable_to_non_nullable
as TrackExtentDto?,totalElevationGain: freezed == totalElevationGain ? _self.totalElevationGain : totalElevationGain // ignore: cast_nullable_to_non_nullable
as double?,endDate: freezed == endDate ? _self.endDate : endDate // ignore: cast_nullable_to_non_nullable
as String?,commentCount: freezed == commentCount ? _self.commentCount : commentCount // ignore: cast_nullable_to_non_nullable
as int?,excerpt: freezed == excerpt ? _self.excerpt : excerpt // ignore: cast_nullable_to_non_nullable
as String?,weather: freezed == weather ? _self.weather : weather // ignore: cast_nullable_to_non_nullable
as RideWeatherSummaryDto?,totalDistance: freezed == totalDistance ? _self.totalDistance : totalDistance // ignore: cast_nullable_to_non_nullable
as double?,
  ));
}
/// Create a copy of TripDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TeamPublicationDtoCopyWith<$Res> get team {
  
  return $TeamPublicationDtoCopyWith<$Res>(_self.team, (value) {
    return _then(_self.copyWith(team: value));
  });
}/// Create a copy of TripDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$MediaDtoCopyWith<$Res> get media {
  
  return $MediaDtoCopyWith<$Res>(_self.media, (value) {
    return _then(_self.copyWith(media: value));
  });
}/// Create a copy of TripDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ContentPermissionsDtoCopyWith<$Res> get permissions {
  
  return $ContentPermissionsDtoCopyWith<$Res>(_self.permissions, (value) {
    return _then(_self.copyWith(permissions: value));
  });
}/// Create a copy of TripDto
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
}/// Create a copy of TripDto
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


/// Adds pattern-matching-related methods to [TripDto].
extension TripDtoPatterns on TripDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _TripDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _TripDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _TripDto value)  $default,){
final _that = this;
switch (_that) {
case _TripDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _TripDto value)?  $default,){
final _that = this;
switch (_that) {
case _TripDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( int version,  TeamPublicationDto team,  String id,  String slug,  String name,  MediaDto media,  List<TagDto> tags,  String dateTime,  String timezone,  bool registered,  String endDateTime,  String status,  String type,  bool finished,  String visibility,  List<PublicUserDto> participants,  List<TripStageDto> stages,  String updatedAt,  ContentPermissionsDto permissions,  int participantCount,  bool deleted,  int stageCount,  String? routeSlug,  String? createdAt,  String? publishAt,  String? thumbnailLightUrl,  String? thumbnailDarkUrl,  String? thumbnailUrl,  TrackExtentDto? thumbnailExtent,  double? totalElevationGain,  String? endDate,  int? commentCount,  String? excerpt,  RideWeatherSummaryDto? weather,  double? totalDistance)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _TripDto() when $default != null:
return $default(_that.version,_that.team,_that.id,_that.slug,_that.name,_that.media,_that.tags,_that.dateTime,_that.timezone,_that.registered,_that.endDateTime,_that.status,_that.type,_that.finished,_that.visibility,_that.participants,_that.stages,_that.updatedAt,_that.permissions,_that.participantCount,_that.deleted,_that.stageCount,_that.routeSlug,_that.createdAt,_that.publishAt,_that.thumbnailLightUrl,_that.thumbnailDarkUrl,_that.thumbnailUrl,_that.thumbnailExtent,_that.totalElevationGain,_that.endDate,_that.commentCount,_that.excerpt,_that.weather,_that.totalDistance);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( int version,  TeamPublicationDto team,  String id,  String slug,  String name,  MediaDto media,  List<TagDto> tags,  String dateTime,  String timezone,  bool registered,  String endDateTime,  String status,  String type,  bool finished,  String visibility,  List<PublicUserDto> participants,  List<TripStageDto> stages,  String updatedAt,  ContentPermissionsDto permissions,  int participantCount,  bool deleted,  int stageCount,  String? routeSlug,  String? createdAt,  String? publishAt,  String? thumbnailLightUrl,  String? thumbnailDarkUrl,  String? thumbnailUrl,  TrackExtentDto? thumbnailExtent,  double? totalElevationGain,  String? endDate,  int? commentCount,  String? excerpt,  RideWeatherSummaryDto? weather,  double? totalDistance)  $default,) {final _that = this;
switch (_that) {
case _TripDto():
return $default(_that.version,_that.team,_that.id,_that.slug,_that.name,_that.media,_that.tags,_that.dateTime,_that.timezone,_that.registered,_that.endDateTime,_that.status,_that.type,_that.finished,_that.visibility,_that.participants,_that.stages,_that.updatedAt,_that.permissions,_that.participantCount,_that.deleted,_that.stageCount,_that.routeSlug,_that.createdAt,_that.publishAt,_that.thumbnailLightUrl,_that.thumbnailDarkUrl,_that.thumbnailUrl,_that.thumbnailExtent,_that.totalElevationGain,_that.endDate,_that.commentCount,_that.excerpt,_that.weather,_that.totalDistance);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( int version,  TeamPublicationDto team,  String id,  String slug,  String name,  MediaDto media,  List<TagDto> tags,  String dateTime,  String timezone,  bool registered,  String endDateTime,  String status,  String type,  bool finished,  String visibility,  List<PublicUserDto> participants,  List<TripStageDto> stages,  String updatedAt,  ContentPermissionsDto permissions,  int participantCount,  bool deleted,  int stageCount,  String? routeSlug,  String? createdAt,  String? publishAt,  String? thumbnailLightUrl,  String? thumbnailDarkUrl,  String? thumbnailUrl,  TrackExtentDto? thumbnailExtent,  double? totalElevationGain,  String? endDate,  int? commentCount,  String? excerpt,  RideWeatherSummaryDto? weather,  double? totalDistance)?  $default,) {final _that = this;
switch (_that) {
case _TripDto() when $default != null:
return $default(_that.version,_that.team,_that.id,_that.slug,_that.name,_that.media,_that.tags,_that.dateTime,_that.timezone,_that.registered,_that.endDateTime,_that.status,_that.type,_that.finished,_that.visibility,_that.participants,_that.stages,_that.updatedAt,_that.permissions,_that.participantCount,_that.deleted,_that.stageCount,_that.routeSlug,_that.createdAt,_that.publishAt,_that.thumbnailLightUrl,_that.thumbnailDarkUrl,_that.thumbnailUrl,_that.thumbnailExtent,_that.totalElevationGain,_that.endDate,_that.commentCount,_that.excerpt,_that.weather,_that.totalDistance);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _TripDto implements TripDto {
  const _TripDto({required this.version, required this.team, required this.id, required this.slug, required this.name, required this.media, required  List<TagDto> tags, required this.dateTime, required this.timezone, required this.registered, required this.endDateTime, required this.status, required this.type, required this.finished, required this.visibility, required  List<PublicUserDto> participants, required  List<TripStageDto> stages, required this.updatedAt, required this.permissions, required this.participantCount, required this.deleted, required this.stageCount, this.routeSlug, this.createdAt, this.publishAt, this.thumbnailLightUrl, this.thumbnailDarkUrl, this.thumbnailUrl, this.thumbnailExtent, this.totalElevationGain, this.endDate, this.commentCount, this.excerpt, this.weather, this.totalDistance}): _tags = tags,_participants = participants,_stages = stages;
  factory _TripDto.fromJson(Map<String, dynamic> json) => _$TripDtoFromJson(json);

/// Revision counter of the trip, raised by every save of the trip or of its stages and by a scheduled publication. Sent back as TripRequest.expectedVersion, it makes a stale save fail with 409 TRIP_VERSION_CONFLICT instead of overwriting.
@override final  int version;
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
/// The team's TRIP tags the trip carries, sorted by label. Empty when it carries none.
 final  List<TagDto> _tags;
/// The team's TRIP tags the trip carries, sorted by label. Empty when it carries none.
@override List<TagDto> get tags {
  if (_tags is EqualUnmodifiableListView) return _tags;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_tags);
}

/// Trip start date/time
@override final  String dateTime;
/// IANA zone the trip's times were entered in and read in: its first stage's, else its route's, else the team's. dateTime, endDate, endDateTime and publishAt are rendezvous in this zone.
@override final  String timezone;
/// Whether the current user is registered for this trip. False if anonymous.
@override final  bool registered;
/// When the trip is over, computed by the server: the end of its latest stage — its departure plus its route's length at its average speed, or plus 3 hours when the stage has no speed or no route — or dateTime plus 3 hours for a trip with no stage. What the upcoming and past lists (when=UPCOMING|PAST) and the calendar read.
@override final  String endDateTime;
/// Publication status
@override final  String status;
/// Type
@override final  String type;
/// Whether the trip is over, computed by the server when the response is built: its last stage (endDate, or dateTime when there is none) has started. Independent of status — a past cancelled trip is both CANCELLED and finished.
@override final  bool finished;
/// Visibility level
@override final  String visibility;
/// The first participants of the trip (at most 8), earliest registrations first — enough to draw avatars; empty on a list row. participantCount is the total; the whole list is paginated and searched by GET …/trips/{tripSlug}/participants. Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays.
 final  List<PublicUserDto> _participants;
/// The first participants of the trip (at most 8), earliest registrations first — enough to draw avatars; empty on a list row. participantCount is the total; the whole list is paginated and searched by GET …/trips/{tripSlug}/participants. Always empty for a caller who is not a member of the team (member names are never sent to anyone else): the count stays.
@override List<PublicUserDto> get participants {
  if (_participants is EqualUnmodifiableListView) return _participants;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_participants);
}

/// Trip stages
 final  List<TripStageDto> _stages;
/// Trip stages
@override List<TripStageDto> get stages {
  if (_stages is EqualUnmodifiableListView) return _stages;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_stages);
}

/// Last edit of the entity's own content: what ?updatedSince= compares with. Counters, weather, thumbnails and the caller's own fields can change without it.
@override final  String updatedAt;
/// What the caller may do with the trip: edit, delete, register, comment, see who goes. allowedVisibilities is only on the detail.
@override final  ContentPermissionsDto permissions;
/// Number of participants
@override final  int participantCount;
/// Whether the trip is soft-deleted
@override final  bool deleted;
/// Number of stages
@override final  int stageCount;
/// Route slug
@override final  String? routeSlug;
/// Creation timestamp
@override final  String? createdAt;
/// Publication timestamp
@override final  String? publishAt;
/// Thumbnail URL (light). Opaque URL: may carry a query string; substitute {size} only.
@override final  String? thumbnailLightUrl;
/// Thumbnail URL (dark). Opaque URL: may carry a query string; substitute {size} only.
@override final  String? thumbnailDarkUrl;
/// The one thumbnail to show when the client does not theme its cards: the light variant if there is one, else the dark one. Saves a compact row from carrying media.assets just to find a picture. Opaque URL: may carry a query string; substitute {size} only.
@override final  String? thumbnailUrl;
/// Where the tracks are in the thumbnail, the same for its light and dark variants. Null without a thumbnail, or for one not redrawn yet: show it as any picture.
@override final  TrackExtentDto? thumbnailExtent;
/// Elevation gain in metres over every stage that has a route. Null when no stage has one.
@override final  double? totalElevationGain;
/// Date of the last stage — the day the trip ends. Null when the trip has no stage, in which case it lasts a day and dateTime is both ends.
@override final  String? endDate;
/// Number of comments, replies included. Absent when the caller may not read the comments of this trip — comments are members-only, so an outsider is told nothing, not even zero.
@override final  int? commentCount;
/// Plain-text opening of the markdown body, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the body holds no text. Lets a list row render its two lines without the body being sent at all — see the 'view' parameter.
@override final  String? excerpt;
/// The weather line of a list card: that of the trip's next leg — its first stage still to leave, else the trip itself when it has no stage — at the start of its route, over the window from its departure to its estimated arrival. Absent when there is nothing to show — trip finished, draft or cancelled, next stage without a route, forecast not in cache yet — and on the trip's own detail, which reads getTripWeather; present only with status OK, STALE or NOT_YET_AVAILABLE.
@override final  RideWeatherSummaryDto? weather;
/// Distance in metres over every stage that has a route. Null when no stage has one — an unrouted trip has no distance, which is not the same as a distance of zero.
@override final  double? totalDistance;

/// Create a copy of TripDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$TripDtoCopyWith<_TripDto> get copyWith => __$TripDtoCopyWithImpl<_TripDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$TripDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _TripDto&&(identical(other.version, version) || other.version == version)&&(identical(other.team, team) || other.team == team)&&(identical(other.id, id) || other.id == id)&&(identical(other.slug, slug) || other.slug == slug)&&(identical(other.name, name) || other.name == name)&&(identical(other.media, media) || other.media == media)&&const DeepCollectionEquality().equals(other.tags, _tags)&&(identical(other.dateTime, dateTime) || other.dateTime == dateTime)&&(identical(other.timezone, timezone) || other.timezone == timezone)&&(identical(other.registered, registered) || other.registered == registered)&&(identical(other.endDateTime, endDateTime) || other.endDateTime == endDateTime)&&(identical(other.status, status) || other.status == status)&&(identical(other.type, type) || other.type == type)&&(identical(other.finished, finished) || other.finished == finished)&&(identical(other.visibility, visibility) || other.visibility == visibility)&&const DeepCollectionEquality().equals(other.participants, _participants)&&const DeepCollectionEquality().equals(other.stages, _stages)&&(identical(other.updatedAt, updatedAt) || other.updatedAt == updatedAt)&&(identical(other.permissions, permissions) || other.permissions == permissions)&&(identical(other.participantCount, participantCount) || other.participantCount == participantCount)&&(identical(other.deleted, deleted) || other.deleted == deleted)&&(identical(other.stageCount, stageCount) || other.stageCount == stageCount)&&(identical(other.routeSlug, routeSlug) || other.routeSlug == routeSlug)&&(identical(other.createdAt, createdAt) || other.createdAt == createdAt)&&(identical(other.publishAt, publishAt) || other.publishAt == publishAt)&&(identical(other.thumbnailLightUrl, thumbnailLightUrl) || other.thumbnailLightUrl == thumbnailLightUrl)&&(identical(other.thumbnailDarkUrl, thumbnailDarkUrl) || other.thumbnailDarkUrl == thumbnailDarkUrl)&&(identical(other.thumbnailUrl, thumbnailUrl) || other.thumbnailUrl == thumbnailUrl)&&(identical(other.thumbnailExtent, thumbnailExtent) || other.thumbnailExtent == thumbnailExtent)&&(identical(other.totalElevationGain, totalElevationGain) || other.totalElevationGain == totalElevationGain)&&(identical(other.endDate, endDate) || other.endDate == endDate)&&(identical(other.commentCount, commentCount) || other.commentCount == commentCount)&&(identical(other.excerpt, excerpt) || other.excerpt == excerpt)&&(identical(other.weather, weather) || other.weather == weather)&&(identical(other.totalDistance, totalDistance) || other.totalDistance == totalDistance));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hashAll([runtimeType,version,team,id,slug,name,media,const DeepCollectionEquality().hash(_tags),dateTime,timezone,registered,endDateTime,status,type,finished,visibility,const DeepCollectionEquality().hash(_participants),const DeepCollectionEquality().hash(_stages),updatedAt,permissions,participantCount,deleted,stageCount,routeSlug,createdAt,publishAt,thumbnailLightUrl,thumbnailDarkUrl,thumbnailUrl,thumbnailExtent,totalElevationGain,endDate,commentCount,excerpt,weather,totalDistance]);
}

@override
String toString() {
    return 'TripDto(version: $version, team: $team, id: $id, slug: $slug, name: $name, media: $media, tags: $tags, dateTime: $dateTime, timezone: $timezone, registered: $registered, endDateTime: $endDateTime, status: $status, type: $type, finished: $finished, visibility: $visibility, participants: $participants, stages: $stages, updatedAt: $updatedAt, permissions: $permissions, participantCount: $participantCount, deleted: $deleted, stageCount: $stageCount, routeSlug: $routeSlug, createdAt: $createdAt, publishAt: $publishAt, thumbnailLightUrl: $thumbnailLightUrl, thumbnailDarkUrl: $thumbnailDarkUrl, thumbnailUrl: $thumbnailUrl, thumbnailExtent: $thumbnailExtent, totalElevationGain: $totalElevationGain, endDate: $endDate, commentCount: $commentCount, excerpt: $excerpt, weather: $weather, totalDistance: $totalDistance)';
}


}

/// @nodoc
abstract mixin class _$TripDtoCopyWith<$Res> implements $TripDtoCopyWith<$Res> {
  factory _$TripDtoCopyWith(_TripDto value, $Res Function(_TripDto) _then) = __$TripDtoCopyWithImpl;
@override @useResult
$Res call({
 int version, TeamPublicationDto team, String id, String slug, String name, MediaDto media, List<TagDto> tags, String dateTime, String timezone, bool registered, String endDateTime, String status, String type, bool finished, String visibility, List<PublicUserDto> participants, List<TripStageDto> stages, String updatedAt, ContentPermissionsDto permissions, int participantCount, bool deleted, int stageCount, String? routeSlug, String? createdAt, String? publishAt, String? thumbnailLightUrl, String? thumbnailDarkUrl, String? thumbnailUrl, TrackExtentDto? thumbnailExtent, double? totalElevationGain, String? endDate, int? commentCount, String? excerpt, RideWeatherSummaryDto? weather, double? totalDistance
});


@override $TeamPublicationDtoCopyWith<$Res> get team;@override $MediaDtoCopyWith<$Res> get media;@override $ContentPermissionsDtoCopyWith<$Res> get permissions;@override $TrackExtentDtoCopyWith<$Res>? get thumbnailExtent;@override $RideWeatherSummaryDtoCopyWith<$Res>? get weather;

}
/// @nodoc
class __$TripDtoCopyWithImpl<$Res>
    implements _$TripDtoCopyWith<$Res> {
  __$TripDtoCopyWithImpl(this._self, this._then);

  final _TripDto _self;
  final $Res Function(_TripDto) _then;

/// Create a copy of TripDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? version = null,Object? team = null,Object? id = null,Object? slug = null,Object? name = null,Object? media = null,Object? tags = null,Object? dateTime = null,Object? timezone = null,Object? registered = null,Object? endDateTime = null,Object? status = null,Object? type = null,Object? finished = null,Object? visibility = null,Object? participants = null,Object? stages = null,Object? updatedAt = null,Object? permissions = null,Object? participantCount = null,Object? deleted = null,Object? stageCount = null,Object? routeSlug = freezed,Object? createdAt = freezed,Object? publishAt = freezed,Object? thumbnailLightUrl = freezed,Object? thumbnailDarkUrl = freezed,Object? thumbnailUrl = freezed,Object? thumbnailExtent = freezed,Object? totalElevationGain = freezed,Object? endDate = freezed,Object? commentCount = freezed,Object? excerpt = freezed,Object? weather = freezed,Object? totalDistance = freezed,}) {
  return _then(_TripDto(
version: null == version ? _self.version : version // ignore: cast_nullable_to_non_nullable
as int,team: null == team ? _self.team : team // ignore: cast_nullable_to_non_nullable
as TeamPublicationDto,id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,slug: null == slug ? _self.slug : slug // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,media: null == media ? _self.media : media // ignore: cast_nullable_to_non_nullable
as MediaDto,tags: null == tags ? _self._tags : tags // ignore: cast_nullable_to_non_nullable
as List<TagDto>,dateTime: null == dateTime ? _self.dateTime : dateTime // ignore: cast_nullable_to_non_nullable
as String,timezone: null == timezone ? _self.timezone : timezone // ignore: cast_nullable_to_non_nullable
as String,registered: null == registered ? _self.registered : registered // ignore: cast_nullable_to_non_nullable
as bool,endDateTime: null == endDateTime ? _self.endDateTime : endDateTime // ignore: cast_nullable_to_non_nullable
as String,status: null == status ? _self.status : status // ignore: cast_nullable_to_non_nullable
as String,type: null == type ? _self.type : type // ignore: cast_nullable_to_non_nullable
as String,finished: null == finished ? _self.finished : finished // ignore: cast_nullable_to_non_nullable
as bool,visibility: null == visibility ? _self.visibility : visibility // ignore: cast_nullable_to_non_nullable
as String,participants: null == participants ? _self._participants : participants // ignore: cast_nullable_to_non_nullable
as List<PublicUserDto>,stages: null == stages ? _self._stages : stages // ignore: cast_nullable_to_non_nullable
as List<TripStageDto>,updatedAt: null == updatedAt ? _self.updatedAt : updatedAt // ignore: cast_nullable_to_non_nullable
as String,permissions: null == permissions ? _self.permissions : permissions // ignore: cast_nullable_to_non_nullable
as ContentPermissionsDto,participantCount: null == participantCount ? _self.participantCount : participantCount // ignore: cast_nullable_to_non_nullable
as int,deleted: null == deleted ? _self.deleted : deleted // ignore: cast_nullable_to_non_nullable
as bool,stageCount: null == stageCount ? _self.stageCount : stageCount // ignore: cast_nullable_to_non_nullable
as int,routeSlug: freezed == routeSlug ? _self.routeSlug : routeSlug // ignore: cast_nullable_to_non_nullable
as String?,createdAt: freezed == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String?,publishAt: freezed == publishAt ? _self.publishAt : publishAt // ignore: cast_nullable_to_non_nullable
as String?,thumbnailLightUrl: freezed == thumbnailLightUrl ? _self.thumbnailLightUrl : thumbnailLightUrl // ignore: cast_nullable_to_non_nullable
as String?,thumbnailDarkUrl: freezed == thumbnailDarkUrl ? _self.thumbnailDarkUrl : thumbnailDarkUrl // ignore: cast_nullable_to_non_nullable
as String?,thumbnailUrl: freezed == thumbnailUrl ? _self.thumbnailUrl : thumbnailUrl // ignore: cast_nullable_to_non_nullable
as String?,thumbnailExtent: freezed == thumbnailExtent ? _self.thumbnailExtent : thumbnailExtent // ignore: cast_nullable_to_non_nullable
as TrackExtentDto?,totalElevationGain: freezed == totalElevationGain ? _self.totalElevationGain : totalElevationGain // ignore: cast_nullable_to_non_nullable
as double?,endDate: freezed == endDate ? _self.endDate : endDate // ignore: cast_nullable_to_non_nullable
as String?,commentCount: freezed == commentCount ? _self.commentCount : commentCount // ignore: cast_nullable_to_non_nullable
as int?,excerpt: freezed == excerpt ? _self.excerpt : excerpt // ignore: cast_nullable_to_non_nullable
as String?,weather: freezed == weather ? _self.weather : weather // ignore: cast_nullable_to_non_nullable
as RideWeatherSummaryDto?,totalDistance: freezed == totalDistance ? _self.totalDistance : totalDistance // ignore: cast_nullable_to_non_nullable
as double?,
  ));
}

/// Create a copy of TripDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TeamPublicationDtoCopyWith<$Res> get team {
  
  return $TeamPublicationDtoCopyWith<$Res>(_self.team, (value) {
    return _then(_self.copyWith(team: value));
  });
}/// Create a copy of TripDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$MediaDtoCopyWith<$Res> get media {
  
  return $MediaDtoCopyWith<$Res>(_self.media, (value) {
    return _then(_self.copyWith(media: value));
  });
}/// Create a copy of TripDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ContentPermissionsDtoCopyWith<$Res> get permissions {
  
  return $ContentPermissionsDtoCopyWith<$Res>(_self.permissions, (value) {
    return _then(_self.copyWith(permissions: value));
  });
}/// Create a copy of TripDto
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
}/// Create a copy of TripDto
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
