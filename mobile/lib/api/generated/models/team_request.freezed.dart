// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'team_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$TeamRequest {

/// Team name
 String get name;/// Media
 MediaDto get media;/// Team visibility. Any of the three, at creation and on update. Going private makes the team's public content team-only.
 String get visibility;/// Trips enabled for team
 bool get enableTrips;/// Ads enabled for team
 bool get enableAds;/// Posts enabled for team
 bool get enablePosts;/// Rides enabled for team
 bool get enableRides;/// Routes enabled for team
 bool get enableRoutes;/// Member directory readable by every member, not just administrators. Organisers always see the directory; what this flag adds for them is the role and join date of each member.
 bool get enableMemberDirectory;/// Whether a new post starts signed by the team rather than by its author. Omitted: left as it is (on for a new team).
 bool? get postsAsTeamByDefault;/// Team location coordinates [longitude, latitude]
 TeamRequestGeometry? get geometry;/// The team's IANA zone (Europe/Paris): the one its rides, trips and posts fall back on when no place locates them. Validated against the JDK's timezone database, else 400 INVALID_TIMEZONE. Omitted: Europe/Paris on a creation, left as it is on an update. Changing it keeps the wall time of the upcoming rides, trips and posts that no place locates.
 String? get timezone;/// Whether anyone of the domain may join the team freely. Only meaningful for a public or unlisted team. Omitted: true on a creation, left as it is on an update.
 bool? get joinable;/// Default start place ID (TSID), a place of this team, else 404. Prefilled on a new ride. Null: none (on an update, clears it). Ignored on a creation.
 String? get defaultStartPlaceId;/// Default end place ID (TSID), a place of this team, else 404. Prefilled on a new ride. Null: none (on an update, clears it). Ignored on a creation.
 String? get defaultEndPlaceId;/// Whether ride groups carry a maximum size (GroupRequest.maxParticipants). Off: the size is hidden from every DTO, ignored on write (the stored values are kept) and never enforced. Omitted: true on a creation, left as it is on an update.
 bool? get enableGroupCapacity;/// Whether a ride group may have a capitaine (GroupRequest.leaderId, RideGroupDto.leader). Off: hidden, ignored on write (the stored values are kept), the capitaine is not notified. Omitted: true on a creation, left as it is on an update.
 bool? get enableGroupLeader;/// The team's meeting place, read on a creation only (ignored on an update). Creates a place of the team, usable as start and end, located at `geometry` of this request (without a position when it is absent), and sets it as the default start and end place. Null: no place is created.
 TeamMeetingPlaceRequest? get meetingPlace;/// Whether captains and organizers may tell, after a ride, who came and how it went. Off: the texts already written are hidden but kept. Omitted: true on a creation, left as it is on an update. Since 23.5.0
 bool? get enableRideStories;/// Whether captains and organizers may tick, at the start of a ride, who is there. Off: nothing shows; ticks already made are hidden, and still erased 30 days after the start. Omitted: false on a creation, left as it is on an update. Since 23.6.0
 bool? get enableRollCall;
/// Create a copy of TeamRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$TeamRequestCopyWith<TeamRequest> get copyWith => _$TeamRequestCopyWithImpl<TeamRequest>(this as TeamRequest, _$identity);

  /// Serializes this TeamRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as TeamRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is TeamRequest&&(identical(other.name, _this.name) || other.name == _this.name)&&(identical(other.media, _this.media) || other.media == _this.media)&&(identical(other.visibility, _this.visibility) || other.visibility == _this.visibility)&&(identical(other.enableTrips, _this.enableTrips) || other.enableTrips == _this.enableTrips)&&(identical(other.enableAds, _this.enableAds) || other.enableAds == _this.enableAds)&&(identical(other.enablePosts, _this.enablePosts) || other.enablePosts == _this.enablePosts)&&(identical(other.enableRides, _this.enableRides) || other.enableRides == _this.enableRides)&&(identical(other.enableRoutes, _this.enableRoutes) || other.enableRoutes == _this.enableRoutes)&&(identical(other.enableMemberDirectory, _this.enableMemberDirectory) || other.enableMemberDirectory == _this.enableMemberDirectory)&&(identical(other.postsAsTeamByDefault, _this.postsAsTeamByDefault) || other.postsAsTeamByDefault == _this.postsAsTeamByDefault)&&(identical(other.geometry, _this.geometry) || other.geometry == _this.geometry)&&(identical(other.timezone, _this.timezone) || other.timezone == _this.timezone)&&(identical(other.joinable, _this.joinable) || other.joinable == _this.joinable)&&(identical(other.defaultStartPlaceId, _this.defaultStartPlaceId) || other.defaultStartPlaceId == _this.defaultStartPlaceId)&&(identical(other.defaultEndPlaceId, _this.defaultEndPlaceId) || other.defaultEndPlaceId == _this.defaultEndPlaceId)&&(identical(other.enableGroupCapacity, _this.enableGroupCapacity) || other.enableGroupCapacity == _this.enableGroupCapacity)&&(identical(other.enableGroupLeader, _this.enableGroupLeader) || other.enableGroupLeader == _this.enableGroupLeader)&&(identical(other.meetingPlace, _this.meetingPlace) || other.meetingPlace == _this.meetingPlace)&&(identical(other.enableRideStories, _this.enableRideStories) || other.enableRideStories == _this.enableRideStories)&&(identical(other.enableRollCall, _this.enableRollCall) || other.enableRollCall == _this.enableRollCall));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as TeamRequest;
  return Object.hashAll([runtimeType,_this.name,_this.media,_this.visibility,_this.enableTrips,_this.enableAds,_this.enablePosts,_this.enableRides,_this.enableRoutes,_this.enableMemberDirectory,_this.postsAsTeamByDefault,_this.geometry,_this.timezone,_this.joinable,_this.defaultStartPlaceId,_this.defaultEndPlaceId,_this.enableGroupCapacity,_this.enableGroupLeader,_this.meetingPlace,_this.enableRideStories,_this.enableRollCall]);
}

@override
String toString() {
  final _this = this as TeamRequest;
  return 'TeamRequest(name: ${_this.name}, media: ${_this.media}, visibility: ${_this.visibility}, enableTrips: ${_this.enableTrips}, enableAds: ${_this.enableAds}, enablePosts: ${_this.enablePosts}, enableRides: ${_this.enableRides}, enableRoutes: ${_this.enableRoutes}, enableMemberDirectory: ${_this.enableMemberDirectory}, postsAsTeamByDefault: ${_this.postsAsTeamByDefault}, geometry: ${_this.geometry}, timezone: ${_this.timezone}, joinable: ${_this.joinable}, defaultStartPlaceId: ${_this.defaultStartPlaceId}, defaultEndPlaceId: ${_this.defaultEndPlaceId}, enableGroupCapacity: ${_this.enableGroupCapacity}, enableGroupLeader: ${_this.enableGroupLeader}, meetingPlace: ${_this.meetingPlace}, enableRideStories: ${_this.enableRideStories}, enableRollCall: ${_this.enableRollCall})';
}


}

/// @nodoc
abstract mixin class $TeamRequestCopyWith<$Res>  {
  factory $TeamRequestCopyWith(TeamRequest value, $Res Function(TeamRequest) _then) = _$TeamRequestCopyWithImpl;
@useResult
$Res call({
 String name, MediaDto media, String visibility, bool enableTrips, bool enableAds, bool enablePosts, bool enableRides, bool enableRoutes, bool enableMemberDirectory, bool? postsAsTeamByDefault, TeamRequestGeometry? geometry, String? timezone, bool? joinable, String? defaultStartPlaceId, String? defaultEndPlaceId, bool? enableGroupCapacity, bool? enableGroupLeader, TeamMeetingPlaceRequest? meetingPlace, bool? enableRideStories, bool? enableRollCall
});


$MediaDtoCopyWith<$Res> get media;$TeamRequestGeometryCopyWith<$Res>? get geometry;$TeamMeetingPlaceRequestCopyWith<$Res>? get meetingPlace;

}
/// @nodoc
class _$TeamRequestCopyWithImpl<$Res>
    implements $TeamRequestCopyWith<$Res> {
  _$TeamRequestCopyWithImpl(this._self, this._then);

  final TeamRequest _self;
  final $Res Function(TeamRequest) _then;

/// Create a copy of TeamRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? name = null,Object? media = null,Object? visibility = null,Object? enableTrips = null,Object? enableAds = null,Object? enablePosts = null,Object? enableRides = null,Object? enableRoutes = null,Object? enableMemberDirectory = null,Object? postsAsTeamByDefault = freezed,Object? geometry = freezed,Object? timezone = freezed,Object? joinable = freezed,Object? defaultStartPlaceId = freezed,Object? defaultEndPlaceId = freezed,Object? enableGroupCapacity = freezed,Object? enableGroupLeader = freezed,Object? meetingPlace = freezed,Object? enableRideStories = freezed,Object? enableRollCall = freezed,}) {
  return _then(TeamRequest(
name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,media: null == media ? _self.media : media // ignore: cast_nullable_to_non_nullable
as MediaDto,visibility: null == visibility ? _self.visibility : visibility // ignore: cast_nullable_to_non_nullable
as String,enableTrips: null == enableTrips ? _self.enableTrips : enableTrips // ignore: cast_nullable_to_non_nullable
as bool,enableAds: null == enableAds ? _self.enableAds : enableAds // ignore: cast_nullable_to_non_nullable
as bool,enablePosts: null == enablePosts ? _self.enablePosts : enablePosts // ignore: cast_nullable_to_non_nullable
as bool,enableRides: null == enableRides ? _self.enableRides : enableRides // ignore: cast_nullable_to_non_nullable
as bool,enableRoutes: null == enableRoutes ? _self.enableRoutes : enableRoutes // ignore: cast_nullable_to_non_nullable
as bool,enableMemberDirectory: null == enableMemberDirectory ? _self.enableMemberDirectory : enableMemberDirectory // ignore: cast_nullable_to_non_nullable
as bool,postsAsTeamByDefault: freezed == postsAsTeamByDefault ? _self.postsAsTeamByDefault : postsAsTeamByDefault // ignore: cast_nullable_to_non_nullable
as bool?,geometry: freezed == geometry ? _self.geometry : geometry // ignore: cast_nullable_to_non_nullable
as TeamRequestGeometry?,timezone: freezed == timezone ? _self.timezone : timezone // ignore: cast_nullable_to_non_nullable
as String?,joinable: freezed == joinable ? _self.joinable : joinable // ignore: cast_nullable_to_non_nullable
as bool?,defaultStartPlaceId: freezed == defaultStartPlaceId ? _self.defaultStartPlaceId : defaultStartPlaceId // ignore: cast_nullable_to_non_nullable
as String?,defaultEndPlaceId: freezed == defaultEndPlaceId ? _self.defaultEndPlaceId : defaultEndPlaceId // ignore: cast_nullable_to_non_nullable
as String?,enableGroupCapacity: freezed == enableGroupCapacity ? _self.enableGroupCapacity : enableGroupCapacity // ignore: cast_nullable_to_non_nullable
as bool?,enableGroupLeader: freezed == enableGroupLeader ? _self.enableGroupLeader : enableGroupLeader // ignore: cast_nullable_to_non_nullable
as bool?,meetingPlace: freezed == meetingPlace ? _self.meetingPlace : meetingPlace // ignore: cast_nullable_to_non_nullable
as TeamMeetingPlaceRequest?,enableRideStories: freezed == enableRideStories ? _self.enableRideStories : enableRideStories // ignore: cast_nullable_to_non_nullable
as bool?,enableRollCall: freezed == enableRollCall ? _self.enableRollCall : enableRollCall // ignore: cast_nullable_to_non_nullable
as bool?,
  ));
}
/// Create a copy of TeamRequest
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$MediaDtoCopyWith<$Res> get media {
  
  return $MediaDtoCopyWith<$Res>(_self.media, (value) {
    return _then(_self.copyWith(media: value));
  });
}/// Create a copy of TeamRequest
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TeamRequestGeometryCopyWith<$Res>? get geometry {
    if (_self.geometry == null) {
    return null;
  }

  return $TeamRequestGeometryCopyWith<$Res>(_self.geometry!, (value) {
    return _then(_self.copyWith(geometry: value));
  });
}/// Create a copy of TeamRequest
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TeamMeetingPlaceRequestCopyWith<$Res>? get meetingPlace {
    if (_self.meetingPlace == null) {
    return null;
  }

  return $TeamMeetingPlaceRequestCopyWith<$Res>(_self.meetingPlace!, (value) {
    return _then(_self.copyWith(meetingPlace: value));
  });
}
}


/// Adds pattern-matching-related methods to [TeamRequest].
extension TeamRequestPatterns on TeamRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _TeamRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _TeamRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _TeamRequest value)  $default,){
final _that = this;
switch (_that) {
case _TeamRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _TeamRequest value)?  $default,){
final _that = this;
switch (_that) {
case _TeamRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String name,  MediaDto media,  String visibility,  bool enableTrips,  bool enableAds,  bool enablePosts,  bool enableRides,  bool enableRoutes,  bool enableMemberDirectory,  bool? postsAsTeamByDefault,  TeamRequestGeometry? geometry,  String? timezone,  bool? joinable,  String? defaultStartPlaceId,  String? defaultEndPlaceId,  bool? enableGroupCapacity,  bool? enableGroupLeader,  TeamMeetingPlaceRequest? meetingPlace,  bool? enableRideStories,  bool? enableRollCall)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _TeamRequest() when $default != null:
return $default(_that.name,_that.media,_that.visibility,_that.enableTrips,_that.enableAds,_that.enablePosts,_that.enableRides,_that.enableRoutes,_that.enableMemberDirectory,_that.postsAsTeamByDefault,_that.geometry,_that.timezone,_that.joinable,_that.defaultStartPlaceId,_that.defaultEndPlaceId,_that.enableGroupCapacity,_that.enableGroupLeader,_that.meetingPlace,_that.enableRideStories,_that.enableRollCall);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String name,  MediaDto media,  String visibility,  bool enableTrips,  bool enableAds,  bool enablePosts,  bool enableRides,  bool enableRoutes,  bool enableMemberDirectory,  bool? postsAsTeamByDefault,  TeamRequestGeometry? geometry,  String? timezone,  bool? joinable,  String? defaultStartPlaceId,  String? defaultEndPlaceId,  bool? enableGroupCapacity,  bool? enableGroupLeader,  TeamMeetingPlaceRequest? meetingPlace,  bool? enableRideStories,  bool? enableRollCall)  $default,) {final _that = this;
switch (_that) {
case _TeamRequest():
return $default(_that.name,_that.media,_that.visibility,_that.enableTrips,_that.enableAds,_that.enablePosts,_that.enableRides,_that.enableRoutes,_that.enableMemberDirectory,_that.postsAsTeamByDefault,_that.geometry,_that.timezone,_that.joinable,_that.defaultStartPlaceId,_that.defaultEndPlaceId,_that.enableGroupCapacity,_that.enableGroupLeader,_that.meetingPlace,_that.enableRideStories,_that.enableRollCall);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String name,  MediaDto media,  String visibility,  bool enableTrips,  bool enableAds,  bool enablePosts,  bool enableRides,  bool enableRoutes,  bool enableMemberDirectory,  bool? postsAsTeamByDefault,  TeamRequestGeometry? geometry,  String? timezone,  bool? joinable,  String? defaultStartPlaceId,  String? defaultEndPlaceId,  bool? enableGroupCapacity,  bool? enableGroupLeader,  TeamMeetingPlaceRequest? meetingPlace,  bool? enableRideStories,  bool? enableRollCall)?  $default,) {final _that = this;
switch (_that) {
case _TeamRequest() when $default != null:
return $default(_that.name,_that.media,_that.visibility,_that.enableTrips,_that.enableAds,_that.enablePosts,_that.enableRides,_that.enableRoutes,_that.enableMemberDirectory,_that.postsAsTeamByDefault,_that.geometry,_that.timezone,_that.joinable,_that.defaultStartPlaceId,_that.defaultEndPlaceId,_that.enableGroupCapacity,_that.enableGroupLeader,_that.meetingPlace,_that.enableRideStories,_that.enableRollCall);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _TeamRequest implements TeamRequest {
  const _TeamRequest({required this.name, required this.media, required this.visibility, required this.enableTrips, required this.enableAds, required this.enablePosts, required this.enableRides, required this.enableRoutes, required this.enableMemberDirectory, this.postsAsTeamByDefault, this.geometry, this.timezone, this.joinable, this.defaultStartPlaceId, this.defaultEndPlaceId, this.enableGroupCapacity, this.enableGroupLeader, this.meetingPlace, this.enableRideStories, this.enableRollCall});
  factory _TeamRequest.fromJson(Map<String, dynamic> json) => _$TeamRequestFromJson(json);

/// Team name
@override final  String name;
/// Media
@override final  MediaDto media;
/// Team visibility. Any of the three, at creation and on update. Going private makes the team's public content team-only.
@override final  String visibility;
/// Trips enabled for team
@override final  bool enableTrips;
/// Ads enabled for team
@override final  bool enableAds;
/// Posts enabled for team
@override final  bool enablePosts;
/// Rides enabled for team
@override final  bool enableRides;
/// Routes enabled for team
@override final  bool enableRoutes;
/// Member directory readable by every member, not just administrators. Organisers always see the directory; what this flag adds for them is the role and join date of each member.
@override final  bool enableMemberDirectory;
/// Whether a new post starts signed by the team rather than by its author. Omitted: left as it is (on for a new team).
@override final  bool? postsAsTeamByDefault;
/// Team location coordinates [longitude, latitude]
@override final  TeamRequestGeometry? geometry;
/// The team's IANA zone (Europe/Paris): the one its rides, trips and posts fall back on when no place locates them. Validated against the JDK's timezone database, else 400 INVALID_TIMEZONE. Omitted: Europe/Paris on a creation, left as it is on an update. Changing it keeps the wall time of the upcoming rides, trips and posts that no place locates.
@override final  String? timezone;
/// Whether anyone of the domain may join the team freely. Only meaningful for a public or unlisted team. Omitted: true on a creation, left as it is on an update.
@override final  bool? joinable;
/// Default start place ID (TSID), a place of this team, else 404. Prefilled on a new ride. Null: none (on an update, clears it). Ignored on a creation.
@override final  String? defaultStartPlaceId;
/// Default end place ID (TSID), a place of this team, else 404. Prefilled on a new ride. Null: none (on an update, clears it). Ignored on a creation.
@override final  String? defaultEndPlaceId;
/// Whether ride groups carry a maximum size (GroupRequest.maxParticipants). Off: the size is hidden from every DTO, ignored on write (the stored values are kept) and never enforced. Omitted: true on a creation, left as it is on an update.
@override final  bool? enableGroupCapacity;
/// Whether a ride group may have a capitaine (GroupRequest.leaderId, RideGroupDto.leader). Off: hidden, ignored on write (the stored values are kept), the capitaine is not notified. Omitted: true on a creation, left as it is on an update.
@override final  bool? enableGroupLeader;
/// The team's meeting place, read on a creation only (ignored on an update). Creates a place of the team, usable as start and end, located at `geometry` of this request (without a position when it is absent), and sets it as the default start and end place. Null: no place is created.
@override final  TeamMeetingPlaceRequest? meetingPlace;
/// Whether captains and organizers may tell, after a ride, who came and how it went. Off: the texts already written are hidden but kept. Omitted: true on a creation, left as it is on an update. Since 23.5.0
@override final  bool? enableRideStories;
/// Whether captains and organizers may tick, at the start of a ride, who is there. Off: nothing shows; ticks already made are hidden, and still erased 30 days after the start. Omitted: false on a creation, left as it is on an update. Since 23.6.0
@override final  bool? enableRollCall;

/// Create a copy of TeamRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$TeamRequestCopyWith<_TeamRequest> get copyWith => __$TeamRequestCopyWithImpl<_TeamRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$TeamRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _TeamRequest&&(identical(other.name, name) || other.name == name)&&(identical(other.media, media) || other.media == media)&&(identical(other.visibility, visibility) || other.visibility == visibility)&&(identical(other.enableTrips, enableTrips) || other.enableTrips == enableTrips)&&(identical(other.enableAds, enableAds) || other.enableAds == enableAds)&&(identical(other.enablePosts, enablePosts) || other.enablePosts == enablePosts)&&(identical(other.enableRides, enableRides) || other.enableRides == enableRides)&&(identical(other.enableRoutes, enableRoutes) || other.enableRoutes == enableRoutes)&&(identical(other.enableMemberDirectory, enableMemberDirectory) || other.enableMemberDirectory == enableMemberDirectory)&&(identical(other.postsAsTeamByDefault, postsAsTeamByDefault) || other.postsAsTeamByDefault == postsAsTeamByDefault)&&(identical(other.geometry, geometry) || other.geometry == geometry)&&(identical(other.timezone, timezone) || other.timezone == timezone)&&(identical(other.joinable, joinable) || other.joinable == joinable)&&(identical(other.defaultStartPlaceId, defaultStartPlaceId) || other.defaultStartPlaceId == defaultStartPlaceId)&&(identical(other.defaultEndPlaceId, defaultEndPlaceId) || other.defaultEndPlaceId == defaultEndPlaceId)&&(identical(other.enableGroupCapacity, enableGroupCapacity) || other.enableGroupCapacity == enableGroupCapacity)&&(identical(other.enableGroupLeader, enableGroupLeader) || other.enableGroupLeader == enableGroupLeader)&&(identical(other.meetingPlace, meetingPlace) || other.meetingPlace == meetingPlace)&&(identical(other.enableRideStories, enableRideStories) || other.enableRideStories == enableRideStories)&&(identical(other.enableRollCall, enableRollCall) || other.enableRollCall == enableRollCall));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hashAll([runtimeType,name,media,visibility,enableTrips,enableAds,enablePosts,enableRides,enableRoutes,enableMemberDirectory,postsAsTeamByDefault,geometry,timezone,joinable,defaultStartPlaceId,defaultEndPlaceId,enableGroupCapacity,enableGroupLeader,meetingPlace,enableRideStories,enableRollCall]);
}

@override
String toString() {
    return 'TeamRequest(name: $name, media: $media, visibility: $visibility, enableTrips: $enableTrips, enableAds: $enableAds, enablePosts: $enablePosts, enableRides: $enableRides, enableRoutes: $enableRoutes, enableMemberDirectory: $enableMemberDirectory, postsAsTeamByDefault: $postsAsTeamByDefault, geometry: $geometry, timezone: $timezone, joinable: $joinable, defaultStartPlaceId: $defaultStartPlaceId, defaultEndPlaceId: $defaultEndPlaceId, enableGroupCapacity: $enableGroupCapacity, enableGroupLeader: $enableGroupLeader, meetingPlace: $meetingPlace, enableRideStories: $enableRideStories, enableRollCall: $enableRollCall)';
}


}

/// @nodoc
abstract mixin class _$TeamRequestCopyWith<$Res> implements $TeamRequestCopyWith<$Res> {
  factory _$TeamRequestCopyWith(_TeamRequest value, $Res Function(_TeamRequest) _then) = __$TeamRequestCopyWithImpl;
@override @useResult
$Res call({
 String name, MediaDto media, String visibility, bool enableTrips, bool enableAds, bool enablePosts, bool enableRides, bool enableRoutes, bool enableMemberDirectory, bool? postsAsTeamByDefault, TeamRequestGeometry? geometry, String? timezone, bool? joinable, String? defaultStartPlaceId, String? defaultEndPlaceId, bool? enableGroupCapacity, bool? enableGroupLeader, TeamMeetingPlaceRequest? meetingPlace, bool? enableRideStories, bool? enableRollCall
});


@override $MediaDtoCopyWith<$Res> get media;@override $TeamRequestGeometryCopyWith<$Res>? get geometry;@override $TeamMeetingPlaceRequestCopyWith<$Res>? get meetingPlace;

}
/// @nodoc
class __$TeamRequestCopyWithImpl<$Res>
    implements _$TeamRequestCopyWith<$Res> {
  __$TeamRequestCopyWithImpl(this._self, this._then);

  final _TeamRequest _self;
  final $Res Function(_TeamRequest) _then;

/// Create a copy of TeamRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? name = null,Object? media = null,Object? visibility = null,Object? enableTrips = null,Object? enableAds = null,Object? enablePosts = null,Object? enableRides = null,Object? enableRoutes = null,Object? enableMemberDirectory = null,Object? postsAsTeamByDefault = freezed,Object? geometry = freezed,Object? timezone = freezed,Object? joinable = freezed,Object? defaultStartPlaceId = freezed,Object? defaultEndPlaceId = freezed,Object? enableGroupCapacity = freezed,Object? enableGroupLeader = freezed,Object? meetingPlace = freezed,Object? enableRideStories = freezed,Object? enableRollCall = freezed,}) {
  return _then(_TeamRequest(
name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,media: null == media ? _self.media : media // ignore: cast_nullable_to_non_nullable
as MediaDto,visibility: null == visibility ? _self.visibility : visibility // ignore: cast_nullable_to_non_nullable
as String,enableTrips: null == enableTrips ? _self.enableTrips : enableTrips // ignore: cast_nullable_to_non_nullable
as bool,enableAds: null == enableAds ? _self.enableAds : enableAds // ignore: cast_nullable_to_non_nullable
as bool,enablePosts: null == enablePosts ? _self.enablePosts : enablePosts // ignore: cast_nullable_to_non_nullable
as bool,enableRides: null == enableRides ? _self.enableRides : enableRides // ignore: cast_nullable_to_non_nullable
as bool,enableRoutes: null == enableRoutes ? _self.enableRoutes : enableRoutes // ignore: cast_nullable_to_non_nullable
as bool,enableMemberDirectory: null == enableMemberDirectory ? _self.enableMemberDirectory : enableMemberDirectory // ignore: cast_nullable_to_non_nullable
as bool,postsAsTeamByDefault: freezed == postsAsTeamByDefault ? _self.postsAsTeamByDefault : postsAsTeamByDefault // ignore: cast_nullable_to_non_nullable
as bool?,geometry: freezed == geometry ? _self.geometry : geometry // ignore: cast_nullable_to_non_nullable
as TeamRequestGeometry?,timezone: freezed == timezone ? _self.timezone : timezone // ignore: cast_nullable_to_non_nullable
as String?,joinable: freezed == joinable ? _self.joinable : joinable // ignore: cast_nullable_to_non_nullable
as bool?,defaultStartPlaceId: freezed == defaultStartPlaceId ? _self.defaultStartPlaceId : defaultStartPlaceId // ignore: cast_nullable_to_non_nullable
as String?,defaultEndPlaceId: freezed == defaultEndPlaceId ? _self.defaultEndPlaceId : defaultEndPlaceId // ignore: cast_nullable_to_non_nullable
as String?,enableGroupCapacity: freezed == enableGroupCapacity ? _self.enableGroupCapacity : enableGroupCapacity // ignore: cast_nullable_to_non_nullable
as bool?,enableGroupLeader: freezed == enableGroupLeader ? _self.enableGroupLeader : enableGroupLeader // ignore: cast_nullable_to_non_nullable
as bool?,meetingPlace: freezed == meetingPlace ? _self.meetingPlace : meetingPlace // ignore: cast_nullable_to_non_nullable
as TeamMeetingPlaceRequest?,enableRideStories: freezed == enableRideStories ? _self.enableRideStories : enableRideStories // ignore: cast_nullable_to_non_nullable
as bool?,enableRollCall: freezed == enableRollCall ? _self.enableRollCall : enableRollCall // ignore: cast_nullable_to_non_nullable
as bool?,
  ));
}

/// Create a copy of TeamRequest
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$MediaDtoCopyWith<$Res> get media {
  
  return $MediaDtoCopyWith<$Res>(_self.media, (value) {
    return _then(_self.copyWith(media: value));
  });
}/// Create a copy of TeamRequest
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TeamRequestGeometryCopyWith<$Res>? get geometry {
    if (_self.geometry == null) {
    return null;
  }

  return $TeamRequestGeometryCopyWith<$Res>(_self.geometry!, (value) {
    return _then(_self.copyWith(geometry: value));
  });
}/// Create a copy of TeamRequest
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TeamMeetingPlaceRequestCopyWith<$Res>? get meetingPlace {
    if (_self.meetingPlace == null) {
    return null;
  }

  return $TeamMeetingPlaceRequestCopyWith<$Res>(_self.meetingPlace!, (value) {
    return _then(_self.copyWith(meetingPlace: value));
  });
}
}

// dart format on
