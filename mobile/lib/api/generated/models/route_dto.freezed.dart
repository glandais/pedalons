// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'route_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RouteDto {

/// Route ID (TSID)
 String get id;/// Route slug
 String get slug;/// Team
 TeamPublicationDto get team;/// Route name
 String get name;/// Route description
 MediaDto get media;/// Distance in meters
 double get distance;/// Total elevation gain in meters
 double get elevationGain;/// Total elevation loss in meters
 double get elevationLoss;/// Where the elevation profile stands. PENDING: the fast profile (Mapterhorn) is stored and the precise IGN LiDAR HD recomputation is scheduled. HD: the precise profile. FAST: the fast profile is kept, the HD recomputation failed.
 String get elevationState;/// Surface type
 String get surfaceType;/// Whether the route is public
 String get visibility;/// Creation timestamp
 String get createdAt;/// Last edit of the route's own content: what ?updatedSince= compares with. Comment counts, thumbnails, the elevation state and the surface can change without it.
 String get updatedAt;/// Whether the route is soft-deleted
 bool get deleted;/// The team's ROUTE tags the route carries, sorted by label. Empty when it carries none.
 List<TagDto> get tags;/// What the caller may do with the route: edit, delete, comment. A list row and the route of a stage carry no allowedVisibilities; the detail (RouteDetailDto) does.
 ContentPermissionsDto get permissions;/// Plain-text opening of the description, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the description holds no text. Lets a list row render its two lines without the description being sent at all — see the 'view' parameter.
 String? get excerpt;/// URL template of the route's thumbnail, light variant if there is one, else dark. Saves a compact row from carrying media.assets just to find the map preview. Opaque URL: may carry a query string; substitute {size} only.
 String? get thumbnailUrl;/// Where the tracks are in the thumbnail, the same for its light and dark variants. Null for a thumbnail not redrawn yet: show it as any picture. Without a thumbnail, null too, except in the answer of a save, which says where the tracks will be in the one about to be drawn.
 TrackExtentDto? get thumbnailExtent;/// Number of comments, replies included. Absent when the caller may not read the comments of this route — comments are members-only, so an outsider is told nothing, not even zero.
 int? get commentCount;/// Where this route stands at each of the caller's GPS services whose automatic sync is on and which hold it (sent for one of their rides or trip stages, or uploaded by hand), sorted by service. Only ever about the caller's own connections. Absent when there is none — anonymous caller, no such service, or a response that does not report it (create, update).
 List<RouteGpsSyncStatusDto>? get gpsSyncStatuses;/// First point of the route
 RouteDtoStart? get start;/// Last point of the route
 RouteDtoEnd? get end;/// The wind this route suits, as the compass sector it blows from: the route's mean bearing away from its start (WindEstimator), so a wind from this sector is ahead on the way out and behind on the way home. Same convention as the weather's wind direction: a forecast wind from the same sector suits the route, from the opposite one it is a headwind home. Absent when it cannot be estimated (out-and-back, too few points)
 String? get windDirection;/// When the latest ride using this route in one of its groups leaves (the first departure of that ride's groups) — drafts and cancelled ones included, deleted ones and trip stages not; may be ahead of now. Only sent to the organisers and administrators of the route's team and to platform admins: absent for anyone else, and absent for a route no ride uses.
 String? get lastUsedAt;/// The route this one was made as a variant of in the ride sheet, with their shared length. Absent when there is none, when it is deleted, when the caller could not find it in a list of the team's routes (an unlisted or team-only parent is not named to someone outside the team, even if readable by link), and in responses that do not report it (a trip stage's route).
 RouteLineageDto? get derivedFrom;/// ID (TSID) of the ride this route was made for in the ride sheet (RideRequest.createdRouteSlugs). Kept when the route is later used elsewhere or removed from that ride. Absent when made for none, when that ride was purged, for anyone who is not a member of the route's team (like createdBy), and in responses that do not report it (a trip stage's route).
 String? get createdForRideId;/// ID (TSID) of the trip this route was made for in the trip sheet (TripRequest.createdRouteSlugs), under the same rules as createdForRideId. A route is made for a ride or for a trip, never both.
 String? get createdForTripId;
/// Create a copy of RouteDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RouteDtoCopyWith<RouteDto> get copyWith => _$RouteDtoCopyWithImpl<RouteDto>(this as RouteDto, _$identity);

  /// Serializes this RouteDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RouteDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RouteDto&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.slug, _this.slug) || other.slug == _this.slug)&&(identical(other.team, _this.team) || other.team == _this.team)&&(identical(other.name, _this.name) || other.name == _this.name)&&(identical(other.media, _this.media) || other.media == _this.media)&&(identical(other.distance, _this.distance) || other.distance == _this.distance)&&(identical(other.elevationGain, _this.elevationGain) || other.elevationGain == _this.elevationGain)&&(identical(other.elevationLoss, _this.elevationLoss) || other.elevationLoss == _this.elevationLoss)&&(identical(other.elevationState, _this.elevationState) || other.elevationState == _this.elevationState)&&(identical(other.surfaceType, _this.surfaceType) || other.surfaceType == _this.surfaceType)&&(identical(other.visibility, _this.visibility) || other.visibility == _this.visibility)&&(identical(other.createdAt, _this.createdAt) || other.createdAt == _this.createdAt)&&(identical(other.updatedAt, _this.updatedAt) || other.updatedAt == _this.updatedAt)&&(identical(other.deleted, _this.deleted) || other.deleted == _this.deleted)&&const DeepCollectionEquality().equals(other.tags, _this.tags)&&(identical(other.permissions, _this.permissions) || other.permissions == _this.permissions)&&(identical(other.excerpt, _this.excerpt) || other.excerpt == _this.excerpt)&&(identical(other.thumbnailUrl, _this.thumbnailUrl) || other.thumbnailUrl == _this.thumbnailUrl)&&(identical(other.thumbnailExtent, _this.thumbnailExtent) || other.thumbnailExtent == _this.thumbnailExtent)&&(identical(other.commentCount, _this.commentCount) || other.commentCount == _this.commentCount)&&const DeepCollectionEquality().equals(other.gpsSyncStatuses, _this.gpsSyncStatuses)&&(identical(other.start, _this.start) || other.start == _this.start)&&(identical(other.end, _this.end) || other.end == _this.end)&&(identical(other.windDirection, _this.windDirection) || other.windDirection == _this.windDirection)&&(identical(other.lastUsedAt, _this.lastUsedAt) || other.lastUsedAt == _this.lastUsedAt)&&(identical(other.derivedFrom, _this.derivedFrom) || other.derivedFrom == _this.derivedFrom)&&(identical(other.createdForRideId, _this.createdForRideId) || other.createdForRideId == _this.createdForRideId)&&(identical(other.createdForTripId, _this.createdForTripId) || other.createdForTripId == _this.createdForTripId));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RouteDto;
  return Object.hashAll([runtimeType,_this.id,_this.slug,_this.team,_this.name,_this.media,_this.distance,_this.elevationGain,_this.elevationLoss,_this.elevationState,_this.surfaceType,_this.visibility,_this.createdAt,_this.updatedAt,_this.deleted,const DeepCollectionEquality().hash(_this.tags),_this.permissions,_this.excerpt,_this.thumbnailUrl,_this.thumbnailExtent,_this.commentCount,const DeepCollectionEquality().hash(_this.gpsSyncStatuses),_this.start,_this.end,_this.windDirection,_this.lastUsedAt,_this.derivedFrom,_this.createdForRideId,_this.createdForTripId]);
}

@override
String toString() {
  final _this = this as RouteDto;
  return 'RouteDto(id: ${_this.id}, slug: ${_this.slug}, team: ${_this.team}, name: ${_this.name}, media: ${_this.media}, distance: ${_this.distance}, elevationGain: ${_this.elevationGain}, elevationLoss: ${_this.elevationLoss}, elevationState: ${_this.elevationState}, surfaceType: ${_this.surfaceType}, visibility: ${_this.visibility}, createdAt: ${_this.createdAt}, updatedAt: ${_this.updatedAt}, deleted: ${_this.deleted}, tags: ${_this.tags}, permissions: ${_this.permissions}, excerpt: ${_this.excerpt}, thumbnailUrl: ${_this.thumbnailUrl}, thumbnailExtent: ${_this.thumbnailExtent}, commentCount: ${_this.commentCount}, gpsSyncStatuses: ${_this.gpsSyncStatuses}, start: ${_this.start}, end: ${_this.end}, windDirection: ${_this.windDirection}, lastUsedAt: ${_this.lastUsedAt}, derivedFrom: ${_this.derivedFrom}, createdForRideId: ${_this.createdForRideId}, createdForTripId: ${_this.createdForTripId})';
}


}

/// @nodoc
abstract mixin class $RouteDtoCopyWith<$Res>  {
  factory $RouteDtoCopyWith(RouteDto value, $Res Function(RouteDto) _then) = _$RouteDtoCopyWithImpl;
@useResult
$Res call({
 String id, String slug, TeamPublicationDto team, String name, MediaDto media, double distance, double elevationGain, double elevationLoss, String elevationState, String surfaceType, String visibility, String createdAt, String updatedAt, bool deleted, List<TagDto> tags, ContentPermissionsDto permissions, String? excerpt, String? thumbnailUrl, TrackExtentDto? thumbnailExtent, int? commentCount, List<RouteGpsSyncStatusDto>? gpsSyncStatuses, RouteDtoStart? start, RouteDtoEnd? end, String? windDirection, String? lastUsedAt, RouteLineageDto? derivedFrom, String? createdForRideId, String? createdForTripId
});


$TeamPublicationDtoCopyWith<$Res> get team;$MediaDtoCopyWith<$Res> get media;$ContentPermissionsDtoCopyWith<$Res> get permissions;$TrackExtentDtoCopyWith<$Res>? get thumbnailExtent;$RouteDtoStartCopyWith<$Res>? get start;$RouteDtoEndCopyWith<$Res>? get end;$RouteLineageDtoCopyWith<$Res>? get derivedFrom;

}
/// @nodoc
class _$RouteDtoCopyWithImpl<$Res>
    implements $RouteDtoCopyWith<$Res> {
  _$RouteDtoCopyWithImpl(this._self, this._then);

  final RouteDto _self;
  final $Res Function(RouteDto) _then;

/// Create a copy of RouteDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? id = null,Object? slug = null,Object? team = null,Object? name = null,Object? media = null,Object? distance = null,Object? elevationGain = null,Object? elevationLoss = null,Object? elevationState = null,Object? surfaceType = null,Object? visibility = null,Object? createdAt = null,Object? updatedAt = null,Object? deleted = null,Object? tags = null,Object? permissions = null,Object? excerpt = freezed,Object? thumbnailUrl = freezed,Object? thumbnailExtent = freezed,Object? commentCount = freezed,Object? gpsSyncStatuses = freezed,Object? start = freezed,Object? end = freezed,Object? windDirection = freezed,Object? lastUsedAt = freezed,Object? derivedFrom = freezed,Object? createdForRideId = freezed,Object? createdForTripId = freezed,}) {
  return _then(RouteDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,slug: null == slug ? _self.slug : slug // ignore: cast_nullable_to_non_nullable
as String,team: null == team ? _self.team : team // ignore: cast_nullable_to_non_nullable
as TeamPublicationDto,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,media: null == media ? _self.media : media // ignore: cast_nullable_to_non_nullable
as MediaDto,distance: null == distance ? _self.distance : distance // ignore: cast_nullable_to_non_nullable
as double,elevationGain: null == elevationGain ? _self.elevationGain : elevationGain // ignore: cast_nullable_to_non_nullable
as double,elevationLoss: null == elevationLoss ? _self.elevationLoss : elevationLoss // ignore: cast_nullable_to_non_nullable
as double,elevationState: null == elevationState ? _self.elevationState : elevationState // ignore: cast_nullable_to_non_nullable
as String,surfaceType: null == surfaceType ? _self.surfaceType : surfaceType // ignore: cast_nullable_to_non_nullable
as String,visibility: null == visibility ? _self.visibility : visibility // ignore: cast_nullable_to_non_nullable
as String,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String,updatedAt: null == updatedAt ? _self.updatedAt : updatedAt // ignore: cast_nullable_to_non_nullable
as String,deleted: null == deleted ? _self.deleted : deleted // ignore: cast_nullable_to_non_nullable
as bool,tags: null == tags ? _self.tags : tags // ignore: cast_nullable_to_non_nullable
as List<TagDto>,permissions: null == permissions ? _self.permissions : permissions // ignore: cast_nullable_to_non_nullable
as ContentPermissionsDto,excerpt: freezed == excerpt ? _self.excerpt : excerpt // ignore: cast_nullable_to_non_nullable
as String?,thumbnailUrl: freezed == thumbnailUrl ? _self.thumbnailUrl : thumbnailUrl // ignore: cast_nullable_to_non_nullable
as String?,thumbnailExtent: freezed == thumbnailExtent ? _self.thumbnailExtent : thumbnailExtent // ignore: cast_nullable_to_non_nullable
as TrackExtentDto?,commentCount: freezed == commentCount ? _self.commentCount : commentCount // ignore: cast_nullable_to_non_nullable
as int?,gpsSyncStatuses: freezed == gpsSyncStatuses ? _self.gpsSyncStatuses : gpsSyncStatuses // ignore: cast_nullable_to_non_nullable
as List<RouteGpsSyncStatusDto>?,start: freezed == start ? _self.start : start // ignore: cast_nullable_to_non_nullable
as RouteDtoStart?,end: freezed == end ? _self.end : end // ignore: cast_nullable_to_non_nullable
as RouteDtoEnd?,windDirection: freezed == windDirection ? _self.windDirection : windDirection // ignore: cast_nullable_to_non_nullable
as String?,lastUsedAt: freezed == lastUsedAt ? _self.lastUsedAt : lastUsedAt // ignore: cast_nullable_to_non_nullable
as String?,derivedFrom: freezed == derivedFrom ? _self.derivedFrom : derivedFrom // ignore: cast_nullable_to_non_nullable
as RouteLineageDto?,createdForRideId: freezed == createdForRideId ? _self.createdForRideId : createdForRideId // ignore: cast_nullable_to_non_nullable
as String?,createdForTripId: freezed == createdForTripId ? _self.createdForTripId : createdForTripId // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}
/// Create a copy of RouteDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TeamPublicationDtoCopyWith<$Res> get team {
  
  return $TeamPublicationDtoCopyWith<$Res>(_self.team, (value) {
    return _then(_self.copyWith(team: value));
  });
}/// Create a copy of RouteDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$MediaDtoCopyWith<$Res> get media {
  
  return $MediaDtoCopyWith<$Res>(_self.media, (value) {
    return _then(_self.copyWith(media: value));
  });
}/// Create a copy of RouteDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ContentPermissionsDtoCopyWith<$Res> get permissions {
  
  return $ContentPermissionsDtoCopyWith<$Res>(_self.permissions, (value) {
    return _then(_self.copyWith(permissions: value));
  });
}/// Create a copy of RouteDto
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
}/// Create a copy of RouteDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RouteDtoStartCopyWith<$Res>? get start {
    if (_self.start == null) {
    return null;
  }

  return $RouteDtoStartCopyWith<$Res>(_self.start!, (value) {
    return _then(_self.copyWith(start: value));
  });
}/// Create a copy of RouteDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RouteDtoEndCopyWith<$Res>? get end {
    if (_self.end == null) {
    return null;
  }

  return $RouteDtoEndCopyWith<$Res>(_self.end!, (value) {
    return _then(_self.copyWith(end: value));
  });
}/// Create a copy of RouteDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RouteLineageDtoCopyWith<$Res>? get derivedFrom {
    if (_self.derivedFrom == null) {
    return null;
  }

  return $RouteLineageDtoCopyWith<$Res>(_self.derivedFrom!, (value) {
    return _then(_self.copyWith(derivedFrom: value));
  });
}
}


/// Adds pattern-matching-related methods to [RouteDto].
extension RouteDtoPatterns on RouteDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RouteDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RouteDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RouteDto value)  $default,){
final _that = this;
switch (_that) {
case _RouteDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RouteDto value)?  $default,){
final _that = this;
switch (_that) {
case _RouteDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String id,  String slug,  TeamPublicationDto team,  String name,  MediaDto media,  double distance,  double elevationGain,  double elevationLoss,  String elevationState,  String surfaceType,  String visibility,  String createdAt,  String updatedAt,  bool deleted,  List<TagDto> tags,  ContentPermissionsDto permissions,  String? excerpt,  String? thumbnailUrl,  TrackExtentDto? thumbnailExtent,  int? commentCount,  List<RouteGpsSyncStatusDto>? gpsSyncStatuses,  RouteDtoStart? start,  RouteDtoEnd? end,  String? windDirection,  String? lastUsedAt,  RouteLineageDto? derivedFrom,  String? createdForRideId,  String? createdForTripId)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RouteDto() when $default != null:
return $default(_that.id,_that.slug,_that.team,_that.name,_that.media,_that.distance,_that.elevationGain,_that.elevationLoss,_that.elevationState,_that.surfaceType,_that.visibility,_that.createdAt,_that.updatedAt,_that.deleted,_that.tags,_that.permissions,_that.excerpt,_that.thumbnailUrl,_that.thumbnailExtent,_that.commentCount,_that.gpsSyncStatuses,_that.start,_that.end,_that.windDirection,_that.lastUsedAt,_that.derivedFrom,_that.createdForRideId,_that.createdForTripId);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String id,  String slug,  TeamPublicationDto team,  String name,  MediaDto media,  double distance,  double elevationGain,  double elevationLoss,  String elevationState,  String surfaceType,  String visibility,  String createdAt,  String updatedAt,  bool deleted,  List<TagDto> tags,  ContentPermissionsDto permissions,  String? excerpt,  String? thumbnailUrl,  TrackExtentDto? thumbnailExtent,  int? commentCount,  List<RouteGpsSyncStatusDto>? gpsSyncStatuses,  RouteDtoStart? start,  RouteDtoEnd? end,  String? windDirection,  String? lastUsedAt,  RouteLineageDto? derivedFrom,  String? createdForRideId,  String? createdForTripId)  $default,) {final _that = this;
switch (_that) {
case _RouteDto():
return $default(_that.id,_that.slug,_that.team,_that.name,_that.media,_that.distance,_that.elevationGain,_that.elevationLoss,_that.elevationState,_that.surfaceType,_that.visibility,_that.createdAt,_that.updatedAt,_that.deleted,_that.tags,_that.permissions,_that.excerpt,_that.thumbnailUrl,_that.thumbnailExtent,_that.commentCount,_that.gpsSyncStatuses,_that.start,_that.end,_that.windDirection,_that.lastUsedAt,_that.derivedFrom,_that.createdForRideId,_that.createdForTripId);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String id,  String slug,  TeamPublicationDto team,  String name,  MediaDto media,  double distance,  double elevationGain,  double elevationLoss,  String elevationState,  String surfaceType,  String visibility,  String createdAt,  String updatedAt,  bool deleted,  List<TagDto> tags,  ContentPermissionsDto permissions,  String? excerpt,  String? thumbnailUrl,  TrackExtentDto? thumbnailExtent,  int? commentCount,  List<RouteGpsSyncStatusDto>? gpsSyncStatuses,  RouteDtoStart? start,  RouteDtoEnd? end,  String? windDirection,  String? lastUsedAt,  RouteLineageDto? derivedFrom,  String? createdForRideId,  String? createdForTripId)?  $default,) {final _that = this;
switch (_that) {
case _RouteDto() when $default != null:
return $default(_that.id,_that.slug,_that.team,_that.name,_that.media,_that.distance,_that.elevationGain,_that.elevationLoss,_that.elevationState,_that.surfaceType,_that.visibility,_that.createdAt,_that.updatedAt,_that.deleted,_that.tags,_that.permissions,_that.excerpt,_that.thumbnailUrl,_that.thumbnailExtent,_that.commentCount,_that.gpsSyncStatuses,_that.start,_that.end,_that.windDirection,_that.lastUsedAt,_that.derivedFrom,_that.createdForRideId,_that.createdForTripId);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RouteDto implements RouteDto {
  const _RouteDto({required this.id, required this.slug, required this.team, required this.name, required this.media, required this.distance, required this.elevationGain, required this.elevationLoss, required this.elevationState, required this.surfaceType, required this.visibility, required this.createdAt, required this.updatedAt, required this.deleted, required  List<TagDto> tags, required this.permissions, this.excerpt, this.thumbnailUrl, this.thumbnailExtent, this.commentCount,  List<RouteGpsSyncStatusDto>? gpsSyncStatuses, this.start, this.end, this.windDirection, this.lastUsedAt, this.derivedFrom, this.createdForRideId, this.createdForTripId}): _tags = tags,_gpsSyncStatuses = gpsSyncStatuses;
  factory _RouteDto.fromJson(Map<String, dynamic> json) => _$RouteDtoFromJson(json);

/// Route ID (TSID)
@override final  String id;
/// Route slug
@override final  String slug;
/// Team
@override final  TeamPublicationDto team;
/// Route name
@override final  String name;
/// Route description
@override final  MediaDto media;
/// Distance in meters
@override final  double distance;
/// Total elevation gain in meters
@override final  double elevationGain;
/// Total elevation loss in meters
@override final  double elevationLoss;
/// Where the elevation profile stands. PENDING: the fast profile (Mapterhorn) is stored and the precise IGN LiDAR HD recomputation is scheduled. HD: the precise profile. FAST: the fast profile is kept, the HD recomputation failed.
@override final  String elevationState;
/// Surface type
@override final  String surfaceType;
/// Whether the route is public
@override final  String visibility;
/// Creation timestamp
@override final  String createdAt;
/// Last edit of the route's own content: what ?updatedSince= compares with. Comment counts, thumbnails, the elevation state and the surface can change without it.
@override final  String updatedAt;
/// Whether the route is soft-deleted
@override final  bool deleted;
/// The team's ROUTE tags the route carries, sorted by label. Empty when it carries none.
 final  List<TagDto> _tags;
/// The team's ROUTE tags the route carries, sorted by label. Empty when it carries none.
@override List<TagDto> get tags {
  if (_tags is EqualUnmodifiableListView) return _tags;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_tags);
}

/// What the caller may do with the route: edit, delete, comment. A list row and the route of a stage carry no allowedVisibilities; the detail (RouteDetailDto) does.
@override final  ContentPermissionsDto permissions;
/// Plain-text opening of the description, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the description holds no text. Lets a list row render its two lines without the description being sent at all — see the 'view' parameter.
@override final  String? excerpt;
/// URL template of the route's thumbnail, light variant if there is one, else dark. Saves a compact row from carrying media.assets just to find the map preview. Opaque URL: may carry a query string; substitute {size} only.
@override final  String? thumbnailUrl;
/// Where the tracks are in the thumbnail, the same for its light and dark variants. Null for a thumbnail not redrawn yet: show it as any picture. Without a thumbnail, null too, except in the answer of a save, which says where the tracks will be in the one about to be drawn.
@override final  TrackExtentDto? thumbnailExtent;
/// Number of comments, replies included. Absent when the caller may not read the comments of this route — comments are members-only, so an outsider is told nothing, not even zero.
@override final  int? commentCount;
/// Where this route stands at each of the caller's GPS services whose automatic sync is on and which hold it (sent for one of their rides or trip stages, or uploaded by hand), sorted by service. Only ever about the caller's own connections. Absent when there is none — anonymous caller, no such service, or a response that does not report it (create, update).
 final  List<RouteGpsSyncStatusDto>? _gpsSyncStatuses;
/// Where this route stands at each of the caller's GPS services whose automatic sync is on and which hold it (sent for one of their rides or trip stages, or uploaded by hand), sorted by service. Only ever about the caller's own connections. Absent when there is none — anonymous caller, no such service, or a response that does not report it (create, update).
@override List<RouteGpsSyncStatusDto>? get gpsSyncStatuses {
  final value = _gpsSyncStatuses;
  if (value == null) return null;
  if (_gpsSyncStatuses is EqualUnmodifiableListView) return _gpsSyncStatuses;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(value);
}

/// First point of the route
@override final  RouteDtoStart? start;
/// Last point of the route
@override final  RouteDtoEnd? end;
/// The wind this route suits, as the compass sector it blows from: the route's mean bearing away from its start (WindEstimator), so a wind from this sector is ahead on the way out and behind on the way home. Same convention as the weather's wind direction: a forecast wind from the same sector suits the route, from the opposite one it is a headwind home. Absent when it cannot be estimated (out-and-back, too few points)
@override final  String? windDirection;
/// When the latest ride using this route in one of its groups leaves (the first departure of that ride's groups) — drafts and cancelled ones included, deleted ones and trip stages not; may be ahead of now. Only sent to the organisers and administrators of the route's team and to platform admins: absent for anyone else, and absent for a route no ride uses.
@override final  String? lastUsedAt;
/// The route this one was made as a variant of in the ride sheet, with their shared length. Absent when there is none, when it is deleted, when the caller could not find it in a list of the team's routes (an unlisted or team-only parent is not named to someone outside the team, even if readable by link), and in responses that do not report it (a trip stage's route).
@override final  RouteLineageDto? derivedFrom;
/// ID (TSID) of the ride this route was made for in the ride sheet (RideRequest.createdRouteSlugs). Kept when the route is later used elsewhere or removed from that ride. Absent when made for none, when that ride was purged, for anyone who is not a member of the route's team (like createdBy), and in responses that do not report it (a trip stage's route).
@override final  String? createdForRideId;
/// ID (TSID) of the trip this route was made for in the trip sheet (TripRequest.createdRouteSlugs), under the same rules as createdForRideId. A route is made for a ride or for a trip, never both.
@override final  String? createdForTripId;

/// Create a copy of RouteDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RouteDtoCopyWith<_RouteDto> get copyWith => __$RouteDtoCopyWithImpl<_RouteDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RouteDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RouteDto&&(identical(other.id, id) || other.id == id)&&(identical(other.slug, slug) || other.slug == slug)&&(identical(other.team, team) || other.team == team)&&(identical(other.name, name) || other.name == name)&&(identical(other.media, media) || other.media == media)&&(identical(other.distance, distance) || other.distance == distance)&&(identical(other.elevationGain, elevationGain) || other.elevationGain == elevationGain)&&(identical(other.elevationLoss, elevationLoss) || other.elevationLoss == elevationLoss)&&(identical(other.elevationState, elevationState) || other.elevationState == elevationState)&&(identical(other.surfaceType, surfaceType) || other.surfaceType == surfaceType)&&(identical(other.visibility, visibility) || other.visibility == visibility)&&(identical(other.createdAt, createdAt) || other.createdAt == createdAt)&&(identical(other.updatedAt, updatedAt) || other.updatedAt == updatedAt)&&(identical(other.deleted, deleted) || other.deleted == deleted)&&const DeepCollectionEquality().equals(other.tags, _tags)&&(identical(other.permissions, permissions) || other.permissions == permissions)&&(identical(other.excerpt, excerpt) || other.excerpt == excerpt)&&(identical(other.thumbnailUrl, thumbnailUrl) || other.thumbnailUrl == thumbnailUrl)&&(identical(other.thumbnailExtent, thumbnailExtent) || other.thumbnailExtent == thumbnailExtent)&&(identical(other.commentCount, commentCount) || other.commentCount == commentCount)&&const DeepCollectionEquality().equals(other.gpsSyncStatuses, _gpsSyncStatuses)&&(identical(other.start, start) || other.start == start)&&(identical(other.end, end) || other.end == end)&&(identical(other.windDirection, windDirection) || other.windDirection == windDirection)&&(identical(other.lastUsedAt, lastUsedAt) || other.lastUsedAt == lastUsedAt)&&(identical(other.derivedFrom, derivedFrom) || other.derivedFrom == derivedFrom)&&(identical(other.createdForRideId, createdForRideId) || other.createdForRideId == createdForRideId)&&(identical(other.createdForTripId, createdForTripId) || other.createdForTripId == createdForTripId));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hashAll([runtimeType,id,slug,team,name,media,distance,elevationGain,elevationLoss,elevationState,surfaceType,visibility,createdAt,updatedAt,deleted,const DeepCollectionEquality().hash(_tags),permissions,excerpt,thumbnailUrl,thumbnailExtent,commentCount,const DeepCollectionEquality().hash(_gpsSyncStatuses),start,end,windDirection,lastUsedAt,derivedFrom,createdForRideId,createdForTripId]);
}

@override
String toString() {
    return 'RouteDto(id: $id, slug: $slug, team: $team, name: $name, media: $media, distance: $distance, elevationGain: $elevationGain, elevationLoss: $elevationLoss, elevationState: $elevationState, surfaceType: $surfaceType, visibility: $visibility, createdAt: $createdAt, updatedAt: $updatedAt, deleted: $deleted, tags: $tags, permissions: $permissions, excerpt: $excerpt, thumbnailUrl: $thumbnailUrl, thumbnailExtent: $thumbnailExtent, commentCount: $commentCount, gpsSyncStatuses: $gpsSyncStatuses, start: $start, end: $end, windDirection: $windDirection, lastUsedAt: $lastUsedAt, derivedFrom: $derivedFrom, createdForRideId: $createdForRideId, createdForTripId: $createdForTripId)';
}


}

/// @nodoc
abstract mixin class _$RouteDtoCopyWith<$Res> implements $RouteDtoCopyWith<$Res> {
  factory _$RouteDtoCopyWith(_RouteDto value, $Res Function(_RouteDto) _then) = __$RouteDtoCopyWithImpl;
@override @useResult
$Res call({
 String id, String slug, TeamPublicationDto team, String name, MediaDto media, double distance, double elevationGain, double elevationLoss, String elevationState, String surfaceType, String visibility, String createdAt, String updatedAt, bool deleted, List<TagDto> tags, ContentPermissionsDto permissions, String? excerpt, String? thumbnailUrl, TrackExtentDto? thumbnailExtent, int? commentCount, List<RouteGpsSyncStatusDto>? gpsSyncStatuses, RouteDtoStart? start, RouteDtoEnd? end, String? windDirection, String? lastUsedAt, RouteLineageDto? derivedFrom, String? createdForRideId, String? createdForTripId
});


@override $TeamPublicationDtoCopyWith<$Res> get team;@override $MediaDtoCopyWith<$Res> get media;@override $ContentPermissionsDtoCopyWith<$Res> get permissions;@override $TrackExtentDtoCopyWith<$Res>? get thumbnailExtent;@override $RouteDtoStartCopyWith<$Res>? get start;@override $RouteDtoEndCopyWith<$Res>? get end;@override $RouteLineageDtoCopyWith<$Res>? get derivedFrom;

}
/// @nodoc
class __$RouteDtoCopyWithImpl<$Res>
    implements _$RouteDtoCopyWith<$Res> {
  __$RouteDtoCopyWithImpl(this._self, this._then);

  final _RouteDto _self;
  final $Res Function(_RouteDto) _then;

/// Create a copy of RouteDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? id = null,Object? slug = null,Object? team = null,Object? name = null,Object? media = null,Object? distance = null,Object? elevationGain = null,Object? elevationLoss = null,Object? elevationState = null,Object? surfaceType = null,Object? visibility = null,Object? createdAt = null,Object? updatedAt = null,Object? deleted = null,Object? tags = null,Object? permissions = null,Object? excerpt = freezed,Object? thumbnailUrl = freezed,Object? thumbnailExtent = freezed,Object? commentCount = freezed,Object? gpsSyncStatuses = freezed,Object? start = freezed,Object? end = freezed,Object? windDirection = freezed,Object? lastUsedAt = freezed,Object? derivedFrom = freezed,Object? createdForRideId = freezed,Object? createdForTripId = freezed,}) {
  return _then(_RouteDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,slug: null == slug ? _self.slug : slug // ignore: cast_nullable_to_non_nullable
as String,team: null == team ? _self.team : team // ignore: cast_nullable_to_non_nullable
as TeamPublicationDto,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,media: null == media ? _self.media : media // ignore: cast_nullable_to_non_nullable
as MediaDto,distance: null == distance ? _self.distance : distance // ignore: cast_nullable_to_non_nullable
as double,elevationGain: null == elevationGain ? _self.elevationGain : elevationGain // ignore: cast_nullable_to_non_nullable
as double,elevationLoss: null == elevationLoss ? _self.elevationLoss : elevationLoss // ignore: cast_nullable_to_non_nullable
as double,elevationState: null == elevationState ? _self.elevationState : elevationState // ignore: cast_nullable_to_non_nullable
as String,surfaceType: null == surfaceType ? _self.surfaceType : surfaceType // ignore: cast_nullable_to_non_nullable
as String,visibility: null == visibility ? _self.visibility : visibility // ignore: cast_nullable_to_non_nullable
as String,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String,updatedAt: null == updatedAt ? _self.updatedAt : updatedAt // ignore: cast_nullable_to_non_nullable
as String,deleted: null == deleted ? _self.deleted : deleted // ignore: cast_nullable_to_non_nullable
as bool,tags: null == tags ? _self._tags : tags // ignore: cast_nullable_to_non_nullable
as List<TagDto>,permissions: null == permissions ? _self.permissions : permissions // ignore: cast_nullable_to_non_nullable
as ContentPermissionsDto,excerpt: freezed == excerpt ? _self.excerpt : excerpt // ignore: cast_nullable_to_non_nullable
as String?,thumbnailUrl: freezed == thumbnailUrl ? _self.thumbnailUrl : thumbnailUrl // ignore: cast_nullable_to_non_nullable
as String?,thumbnailExtent: freezed == thumbnailExtent ? _self.thumbnailExtent : thumbnailExtent // ignore: cast_nullable_to_non_nullable
as TrackExtentDto?,commentCount: freezed == commentCount ? _self.commentCount : commentCount // ignore: cast_nullable_to_non_nullable
as int?,gpsSyncStatuses: freezed == gpsSyncStatuses ? _self._gpsSyncStatuses : gpsSyncStatuses // ignore: cast_nullable_to_non_nullable
as List<RouteGpsSyncStatusDto>?,start: freezed == start ? _self.start : start // ignore: cast_nullable_to_non_nullable
as RouteDtoStart?,end: freezed == end ? _self.end : end // ignore: cast_nullable_to_non_nullable
as RouteDtoEnd?,windDirection: freezed == windDirection ? _self.windDirection : windDirection // ignore: cast_nullable_to_non_nullable
as String?,lastUsedAt: freezed == lastUsedAt ? _self.lastUsedAt : lastUsedAt // ignore: cast_nullable_to_non_nullable
as String?,derivedFrom: freezed == derivedFrom ? _self.derivedFrom : derivedFrom // ignore: cast_nullable_to_non_nullable
as RouteLineageDto?,createdForRideId: freezed == createdForRideId ? _self.createdForRideId : createdForRideId // ignore: cast_nullable_to_non_nullable
as String?,createdForTripId: freezed == createdForTripId ? _self.createdForTripId : createdForTripId // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

/// Create a copy of RouteDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TeamPublicationDtoCopyWith<$Res> get team {
  
  return $TeamPublicationDtoCopyWith<$Res>(_self.team, (value) {
    return _then(_self.copyWith(team: value));
  });
}/// Create a copy of RouteDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$MediaDtoCopyWith<$Res> get media {
  
  return $MediaDtoCopyWith<$Res>(_self.media, (value) {
    return _then(_self.copyWith(media: value));
  });
}/// Create a copy of RouteDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ContentPermissionsDtoCopyWith<$Res> get permissions {
  
  return $ContentPermissionsDtoCopyWith<$Res>(_self.permissions, (value) {
    return _then(_self.copyWith(permissions: value));
  });
}/// Create a copy of RouteDto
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
}/// Create a copy of RouteDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RouteDtoStartCopyWith<$Res>? get start {
    if (_self.start == null) {
    return null;
  }

  return $RouteDtoStartCopyWith<$Res>(_self.start!, (value) {
    return _then(_self.copyWith(start: value));
  });
}/// Create a copy of RouteDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RouteDtoEndCopyWith<$Res>? get end {
    if (_self.end == null) {
    return null;
  }

  return $RouteDtoEndCopyWith<$Res>(_self.end!, (value) {
    return _then(_self.copyWith(end: value));
  });
}/// Create a copy of RouteDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RouteLineageDtoCopyWith<$Res>? get derivedFrom {
    if (_self.derivedFrom == null) {
    return null;
  }

  return $RouteLineageDtoCopyWith<$Res>(_self.derivedFrom!, (value) {
    return _then(_self.copyWith(derivedFrom: value));
  });
}
}

// dart format on
