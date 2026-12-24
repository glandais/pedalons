// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'ride_template_group_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RideTemplateGroupRequest {

/// Group name
 String get name;/// Group ID (TSID) - only for updates
 String? get id; LocalTime? get time;/// Average speed in km/h
 double? get averageSpeed;/// Maximum participants. Ignored when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity): the stored value is kept.
 int? get maxParticipants;/// What the group rides: ROAD, GRAVEL or MTB. Omit or send null for none — an update then clears it.
 String? get practice;/// Slug of a route of this team, copied onto this group of the rides created from the template. Omitted or null: unchanged on an update, none for a new group. A deleted or unknown route is a 404; a TEAM route under a template that is not TEAM is refused with INCOMPATIBLE_VISIBILITY (see RideTemplateRequest.alignVisibility).
 String? get routeSlug;/// True: removes the group's route. With routeSlug: 400. Omitted, null or false: nothing is removed.
 bool? get clearRoute;/// ID (TSID) of the member who leads this group, copied onto the rides created from the template. Must belong to the team, else 400 (RIDE_GROUP_LEADER_NOT_MEMBER). Omitted or null: unchanged on an update, none for a new group. Ignored when the team has no capitaines (TeamDetailDto.enableGroupLeader): the stored one is kept.
 String? get leaderId;/// True: removes the group's leader. With leaderId: 400. Omitted, null or false: nothing is removed. Ignored when the team has no capitaines.
 bool? get clearLeader;
/// Create a copy of RideTemplateGroupRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RideTemplateGroupRequestCopyWith<RideTemplateGroupRequest> get copyWith => _$RideTemplateGroupRequestCopyWithImpl<RideTemplateGroupRequest>(this as RideTemplateGroupRequest, _$identity);

  /// Serializes this RideTemplateGroupRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RideTemplateGroupRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RideTemplateGroupRequest&&(identical(other.name, _this.name) || other.name == _this.name)&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.time, _this.time) || other.time == _this.time)&&(identical(other.averageSpeed, _this.averageSpeed) || other.averageSpeed == _this.averageSpeed)&&(identical(other.maxParticipants, _this.maxParticipants) || other.maxParticipants == _this.maxParticipants)&&(identical(other.practice, _this.practice) || other.practice == _this.practice)&&(identical(other.routeSlug, _this.routeSlug) || other.routeSlug == _this.routeSlug)&&(identical(other.clearRoute, _this.clearRoute) || other.clearRoute == _this.clearRoute)&&(identical(other.leaderId, _this.leaderId) || other.leaderId == _this.leaderId)&&(identical(other.clearLeader, _this.clearLeader) || other.clearLeader == _this.clearLeader));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RideTemplateGroupRequest;
  return Object.hash(runtimeType,_this.name,_this.id,_this.time,_this.averageSpeed,_this.maxParticipants,_this.practice,_this.routeSlug,_this.clearRoute,_this.leaderId,_this.clearLeader);
}

@override
String toString() {
  final _this = this as RideTemplateGroupRequest;
  return 'RideTemplateGroupRequest(name: ${_this.name}, id: ${_this.id}, time: ${_this.time}, averageSpeed: ${_this.averageSpeed}, maxParticipants: ${_this.maxParticipants}, practice: ${_this.practice}, routeSlug: ${_this.routeSlug}, clearRoute: ${_this.clearRoute}, leaderId: ${_this.leaderId}, clearLeader: ${_this.clearLeader})';
}


}

/// @nodoc
abstract mixin class $RideTemplateGroupRequestCopyWith<$Res>  {
  factory $RideTemplateGroupRequestCopyWith(RideTemplateGroupRequest value, $Res Function(RideTemplateGroupRequest) _then) = _$RideTemplateGroupRequestCopyWithImpl;
@useResult
$Res call({
 String name, String? id, LocalTime? time, double? averageSpeed, int? maxParticipants, String? practice, String? routeSlug, bool? clearRoute, String? leaderId, bool? clearLeader
});




}
/// @nodoc
class _$RideTemplateGroupRequestCopyWithImpl<$Res>
    implements $RideTemplateGroupRequestCopyWith<$Res> {
  _$RideTemplateGroupRequestCopyWithImpl(this._self, this._then);

  final RideTemplateGroupRequest _self;
  final $Res Function(RideTemplateGroupRequest) _then;

/// Create a copy of RideTemplateGroupRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? name = null,Object? id = freezed,Object? time = freezed,Object? averageSpeed = freezed,Object? maxParticipants = freezed,Object? practice = freezed,Object? routeSlug = freezed,Object? clearRoute = freezed,Object? leaderId = freezed,Object? clearLeader = freezed,}) {
  return _then(RideTemplateGroupRequest(
name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,id: freezed == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String?,time: freezed == time ? _self.time : time // ignore: cast_nullable_to_non_nullable
as LocalTime?,averageSpeed: freezed == averageSpeed ? _self.averageSpeed : averageSpeed // ignore: cast_nullable_to_non_nullable
as double?,maxParticipants: freezed == maxParticipants ? _self.maxParticipants : maxParticipants // ignore: cast_nullable_to_non_nullable
as int?,practice: freezed == practice ? _self.practice : practice // ignore: cast_nullable_to_non_nullable
as String?,routeSlug: freezed == routeSlug ? _self.routeSlug : routeSlug // ignore: cast_nullable_to_non_nullable
as String?,clearRoute: freezed == clearRoute ? _self.clearRoute : clearRoute // ignore: cast_nullable_to_non_nullable
as bool?,leaderId: freezed == leaderId ? _self.leaderId : leaderId // ignore: cast_nullable_to_non_nullable
as String?,clearLeader: freezed == clearLeader ? _self.clearLeader : clearLeader // ignore: cast_nullable_to_non_nullable
as bool?,
  ));
}

}


/// Adds pattern-matching-related methods to [RideTemplateGroupRequest].
extension RideTemplateGroupRequestPatterns on RideTemplateGroupRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RideTemplateGroupRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RideTemplateGroupRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RideTemplateGroupRequest value)  $default,){
final _that = this;
switch (_that) {
case _RideTemplateGroupRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RideTemplateGroupRequest value)?  $default,){
final _that = this;
switch (_that) {
case _RideTemplateGroupRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String name,  String? id,  LocalTime? time,  double? averageSpeed,  int? maxParticipants,  String? practice,  String? routeSlug,  bool? clearRoute,  String? leaderId,  bool? clearLeader)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RideTemplateGroupRequest() when $default != null:
return $default(_that.name,_that.id,_that.time,_that.averageSpeed,_that.maxParticipants,_that.practice,_that.routeSlug,_that.clearRoute,_that.leaderId,_that.clearLeader);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String name,  String? id,  LocalTime? time,  double? averageSpeed,  int? maxParticipants,  String? practice,  String? routeSlug,  bool? clearRoute,  String? leaderId,  bool? clearLeader)  $default,) {final _that = this;
switch (_that) {
case _RideTemplateGroupRequest():
return $default(_that.name,_that.id,_that.time,_that.averageSpeed,_that.maxParticipants,_that.practice,_that.routeSlug,_that.clearRoute,_that.leaderId,_that.clearLeader);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String name,  String? id,  LocalTime? time,  double? averageSpeed,  int? maxParticipants,  String? practice,  String? routeSlug,  bool? clearRoute,  String? leaderId,  bool? clearLeader)?  $default,) {final _that = this;
switch (_that) {
case _RideTemplateGroupRequest() when $default != null:
return $default(_that.name,_that.id,_that.time,_that.averageSpeed,_that.maxParticipants,_that.practice,_that.routeSlug,_that.clearRoute,_that.leaderId,_that.clearLeader);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RideTemplateGroupRequest implements RideTemplateGroupRequest {
  const _RideTemplateGroupRequest({required this.name, this.id, this.time, this.averageSpeed, this.maxParticipants, this.practice, this.routeSlug, this.clearRoute, this.leaderId, this.clearLeader});
  factory _RideTemplateGroupRequest.fromJson(Map<String, dynamic> json) => _$RideTemplateGroupRequestFromJson(json);

/// Group name
@override final  String name;
/// Group ID (TSID) - only for updates
@override final  String? id;
@override final  LocalTime? time;
/// Average speed in km/h
@override final  double? averageSpeed;
/// Maximum participants. Ignored when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity): the stored value is kept.
@override final  int? maxParticipants;
/// What the group rides: ROAD, GRAVEL or MTB. Omit or send null for none — an update then clears it.
@override final  String? practice;
/// Slug of a route of this team, copied onto this group of the rides created from the template. Omitted or null: unchanged on an update, none for a new group. A deleted or unknown route is a 404; a TEAM route under a template that is not TEAM is refused with INCOMPATIBLE_VISIBILITY (see RideTemplateRequest.alignVisibility).
@override final  String? routeSlug;
/// True: removes the group's route. With routeSlug: 400. Omitted, null or false: nothing is removed.
@override final  bool? clearRoute;
/// ID (TSID) of the member who leads this group, copied onto the rides created from the template. Must belong to the team, else 400 (RIDE_GROUP_LEADER_NOT_MEMBER). Omitted or null: unchanged on an update, none for a new group. Ignored when the team has no capitaines (TeamDetailDto.enableGroupLeader): the stored one is kept.
@override final  String? leaderId;
/// True: removes the group's leader. With leaderId: 400. Omitted, null or false: nothing is removed. Ignored when the team has no capitaines.
@override final  bool? clearLeader;

/// Create a copy of RideTemplateGroupRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RideTemplateGroupRequestCopyWith<_RideTemplateGroupRequest> get copyWith => __$RideTemplateGroupRequestCopyWithImpl<_RideTemplateGroupRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RideTemplateGroupRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RideTemplateGroupRequest&&(identical(other.name, name) || other.name == name)&&(identical(other.id, id) || other.id == id)&&(identical(other.time, time) || other.time == time)&&(identical(other.averageSpeed, averageSpeed) || other.averageSpeed == averageSpeed)&&(identical(other.maxParticipants, maxParticipants) || other.maxParticipants == maxParticipants)&&(identical(other.practice, practice) || other.practice == practice)&&(identical(other.routeSlug, routeSlug) || other.routeSlug == routeSlug)&&(identical(other.clearRoute, clearRoute) || other.clearRoute == clearRoute)&&(identical(other.leaderId, leaderId) || other.leaderId == leaderId)&&(identical(other.clearLeader, clearLeader) || other.clearLeader == clearLeader));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,name,id,time,averageSpeed,maxParticipants,practice,routeSlug,clearRoute,leaderId,clearLeader);
}

@override
String toString() {
    return 'RideTemplateGroupRequest(name: $name, id: $id, time: $time, averageSpeed: $averageSpeed, maxParticipants: $maxParticipants, practice: $practice, routeSlug: $routeSlug, clearRoute: $clearRoute, leaderId: $leaderId, clearLeader: $clearLeader)';
}


}

/// @nodoc
abstract mixin class _$RideTemplateGroupRequestCopyWith<$Res> implements $RideTemplateGroupRequestCopyWith<$Res> {
  factory _$RideTemplateGroupRequestCopyWith(_RideTemplateGroupRequest value, $Res Function(_RideTemplateGroupRequest) _then) = __$RideTemplateGroupRequestCopyWithImpl;
@override @useResult
$Res call({
 String name, String? id, LocalTime? time, double? averageSpeed, int? maxParticipants, String? practice, String? routeSlug, bool? clearRoute, String? leaderId, bool? clearLeader
});




}
/// @nodoc
class __$RideTemplateGroupRequestCopyWithImpl<$Res>
    implements _$RideTemplateGroupRequestCopyWith<$Res> {
  __$RideTemplateGroupRequestCopyWithImpl(this._self, this._then);

  final _RideTemplateGroupRequest _self;
  final $Res Function(_RideTemplateGroupRequest) _then;

/// Create a copy of RideTemplateGroupRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? name = null,Object? id = freezed,Object? time = freezed,Object? averageSpeed = freezed,Object? maxParticipants = freezed,Object? practice = freezed,Object? routeSlug = freezed,Object? clearRoute = freezed,Object? leaderId = freezed,Object? clearLeader = freezed,}) {
  return _then(_RideTemplateGroupRequest(
name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,id: freezed == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String?,time: freezed == time ? _self.time : time // ignore: cast_nullable_to_non_nullable
as LocalTime?,averageSpeed: freezed == averageSpeed ? _self.averageSpeed : averageSpeed // ignore: cast_nullable_to_non_nullable
as double?,maxParticipants: freezed == maxParticipants ? _self.maxParticipants : maxParticipants // ignore: cast_nullable_to_non_nullable
as int?,practice: freezed == practice ? _self.practice : practice // ignore: cast_nullable_to_non_nullable
as String?,routeSlug: freezed == routeSlug ? _self.routeSlug : routeSlug // ignore: cast_nullable_to_non_nullable
as String?,clearRoute: freezed == clearRoute ? _self.clearRoute : clearRoute // ignore: cast_nullable_to_non_nullable
as bool?,leaderId: freezed == leaderId ? _self.leaderId : leaderId // ignore: cast_nullable_to_non_nullable
as String?,clearLeader: freezed == clearLeader ? _self.clearLeader : clearLeader // ignore: cast_nullable_to_non_nullable
as bool?,
  ));
}


}

// dart format on
