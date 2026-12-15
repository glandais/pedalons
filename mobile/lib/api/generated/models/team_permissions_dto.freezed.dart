// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'team_permissions_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$TeamPermissionsDto {

/// Whether the caller may create a ride (POST /teams/{slug}/rides): an organizer or a platform admin, rides and routes on, scope content.
 bool get canCreateRide;/// Whether the caller may create a trip (POST /teams/{slug}/trips): an organizer or a platform admin, trips and routes on, scope content.
 bool get canCreateTrip;/// Whether the caller may create a route (POST /teams/{slug}/routes): an organizer or a platform admin, routes on, scope content.
 bool get canCreateRoute;/// Whether the caller may create a post (POST /teams/{slug}/posts): an organizer or a platform admin, posts on, scope content.
 bool get canCreatePost;/// Whether the caller may create an ad (POST /teams/{slug}/classifieds): a member or a platform admin, ads on, scope participate.
 bool get canCreateAd;/// Whether the caller may change the team (PUT /teams/{slug}) and its pages: an administrator of the team or a platform admin, scope team_admin. Inviting people or changing roles is never open to an application's token, whatever this says.
 bool get canEditTeam;
/// Create a copy of TeamPermissionsDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$TeamPermissionsDtoCopyWith<TeamPermissionsDto> get copyWith => _$TeamPermissionsDtoCopyWithImpl<TeamPermissionsDto>(this as TeamPermissionsDto, _$identity);

  /// Serializes this TeamPermissionsDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as TeamPermissionsDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is TeamPermissionsDto&&(identical(other.canCreateRide, _this.canCreateRide) || other.canCreateRide == _this.canCreateRide)&&(identical(other.canCreateTrip, _this.canCreateTrip) || other.canCreateTrip == _this.canCreateTrip)&&(identical(other.canCreateRoute, _this.canCreateRoute) || other.canCreateRoute == _this.canCreateRoute)&&(identical(other.canCreatePost, _this.canCreatePost) || other.canCreatePost == _this.canCreatePost)&&(identical(other.canCreateAd, _this.canCreateAd) || other.canCreateAd == _this.canCreateAd)&&(identical(other.canEditTeam, _this.canEditTeam) || other.canEditTeam == _this.canEditTeam));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as TeamPermissionsDto;
  return Object.hash(runtimeType,_this.canCreateRide,_this.canCreateTrip,_this.canCreateRoute,_this.canCreatePost,_this.canCreateAd,_this.canEditTeam);
}

@override
String toString() {
  final _this = this as TeamPermissionsDto;
  return 'TeamPermissionsDto(canCreateRide: ${_this.canCreateRide}, canCreateTrip: ${_this.canCreateTrip}, canCreateRoute: ${_this.canCreateRoute}, canCreatePost: ${_this.canCreatePost}, canCreateAd: ${_this.canCreateAd}, canEditTeam: ${_this.canEditTeam})';
}


}

/// @nodoc
abstract mixin class $TeamPermissionsDtoCopyWith<$Res>  {
  factory $TeamPermissionsDtoCopyWith(TeamPermissionsDto value, $Res Function(TeamPermissionsDto) _then) = _$TeamPermissionsDtoCopyWithImpl;
@useResult
$Res call({
 bool canCreateRide, bool canCreateTrip, bool canCreateRoute, bool canCreatePost, bool canCreateAd, bool canEditTeam
});




}
/// @nodoc
class _$TeamPermissionsDtoCopyWithImpl<$Res>
    implements $TeamPermissionsDtoCopyWith<$Res> {
  _$TeamPermissionsDtoCopyWithImpl(this._self, this._then);

  final TeamPermissionsDto _self;
  final $Res Function(TeamPermissionsDto) _then;

/// Create a copy of TeamPermissionsDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? canCreateRide = null,Object? canCreateTrip = null,Object? canCreateRoute = null,Object? canCreatePost = null,Object? canCreateAd = null,Object? canEditTeam = null,}) {
  return _then(TeamPermissionsDto(
canCreateRide: null == canCreateRide ? _self.canCreateRide : canCreateRide // ignore: cast_nullable_to_non_nullable
as bool,canCreateTrip: null == canCreateTrip ? _self.canCreateTrip : canCreateTrip // ignore: cast_nullable_to_non_nullable
as bool,canCreateRoute: null == canCreateRoute ? _self.canCreateRoute : canCreateRoute // ignore: cast_nullable_to_non_nullable
as bool,canCreatePost: null == canCreatePost ? _self.canCreatePost : canCreatePost // ignore: cast_nullable_to_non_nullable
as bool,canCreateAd: null == canCreateAd ? _self.canCreateAd : canCreateAd // ignore: cast_nullable_to_non_nullable
as bool,canEditTeam: null == canEditTeam ? _self.canEditTeam : canEditTeam // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [TeamPermissionsDto].
extension TeamPermissionsDtoPatterns on TeamPermissionsDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _TeamPermissionsDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _TeamPermissionsDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _TeamPermissionsDto value)  $default,){
final _that = this;
switch (_that) {
case _TeamPermissionsDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _TeamPermissionsDto value)?  $default,){
final _that = this;
switch (_that) {
case _TeamPermissionsDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( bool canCreateRide,  bool canCreateTrip,  bool canCreateRoute,  bool canCreatePost,  bool canCreateAd,  bool canEditTeam)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _TeamPermissionsDto() when $default != null:
return $default(_that.canCreateRide,_that.canCreateTrip,_that.canCreateRoute,_that.canCreatePost,_that.canCreateAd,_that.canEditTeam);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( bool canCreateRide,  bool canCreateTrip,  bool canCreateRoute,  bool canCreatePost,  bool canCreateAd,  bool canEditTeam)  $default,) {final _that = this;
switch (_that) {
case _TeamPermissionsDto():
return $default(_that.canCreateRide,_that.canCreateTrip,_that.canCreateRoute,_that.canCreatePost,_that.canCreateAd,_that.canEditTeam);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( bool canCreateRide,  bool canCreateTrip,  bool canCreateRoute,  bool canCreatePost,  bool canCreateAd,  bool canEditTeam)?  $default,) {final _that = this;
switch (_that) {
case _TeamPermissionsDto() when $default != null:
return $default(_that.canCreateRide,_that.canCreateTrip,_that.canCreateRoute,_that.canCreatePost,_that.canCreateAd,_that.canEditTeam);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _TeamPermissionsDto implements TeamPermissionsDto {
  const _TeamPermissionsDto({required this.canCreateRide, required this.canCreateTrip, required this.canCreateRoute, required this.canCreatePost, required this.canCreateAd, required this.canEditTeam});
  factory _TeamPermissionsDto.fromJson(Map<String, dynamic> json) => _$TeamPermissionsDtoFromJson(json);

/// Whether the caller may create a ride (POST /teams/{slug}/rides): an organizer or a platform admin, rides and routes on, scope content.
@override final  bool canCreateRide;
/// Whether the caller may create a trip (POST /teams/{slug}/trips): an organizer or a platform admin, trips and routes on, scope content.
@override final  bool canCreateTrip;
/// Whether the caller may create a route (POST /teams/{slug}/routes): an organizer or a platform admin, routes on, scope content.
@override final  bool canCreateRoute;
/// Whether the caller may create a post (POST /teams/{slug}/posts): an organizer or a platform admin, posts on, scope content.
@override final  bool canCreatePost;
/// Whether the caller may create an ad (POST /teams/{slug}/classifieds): a member or a platform admin, ads on, scope participate.
@override final  bool canCreateAd;
/// Whether the caller may change the team (PUT /teams/{slug}) and its pages: an administrator of the team or a platform admin, scope team_admin. Inviting people or changing roles is never open to an application's token, whatever this says.
@override final  bool canEditTeam;

/// Create a copy of TeamPermissionsDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$TeamPermissionsDtoCopyWith<_TeamPermissionsDto> get copyWith => __$TeamPermissionsDtoCopyWithImpl<_TeamPermissionsDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$TeamPermissionsDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _TeamPermissionsDto&&(identical(other.canCreateRide, canCreateRide) || other.canCreateRide == canCreateRide)&&(identical(other.canCreateTrip, canCreateTrip) || other.canCreateTrip == canCreateTrip)&&(identical(other.canCreateRoute, canCreateRoute) || other.canCreateRoute == canCreateRoute)&&(identical(other.canCreatePost, canCreatePost) || other.canCreatePost == canCreatePost)&&(identical(other.canCreateAd, canCreateAd) || other.canCreateAd == canCreateAd)&&(identical(other.canEditTeam, canEditTeam) || other.canEditTeam == canEditTeam));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,canCreateRide,canCreateTrip,canCreateRoute,canCreatePost,canCreateAd,canEditTeam);
}

@override
String toString() {
    return 'TeamPermissionsDto(canCreateRide: $canCreateRide, canCreateTrip: $canCreateTrip, canCreateRoute: $canCreateRoute, canCreatePost: $canCreatePost, canCreateAd: $canCreateAd, canEditTeam: $canEditTeam)';
}


}

/// @nodoc
abstract mixin class _$TeamPermissionsDtoCopyWith<$Res> implements $TeamPermissionsDtoCopyWith<$Res> {
  factory _$TeamPermissionsDtoCopyWith(_TeamPermissionsDto value, $Res Function(_TeamPermissionsDto) _then) = __$TeamPermissionsDtoCopyWithImpl;
@override @useResult
$Res call({
 bool canCreateRide, bool canCreateTrip, bool canCreateRoute, bool canCreatePost, bool canCreateAd, bool canEditTeam
});




}
/// @nodoc
class __$TeamPermissionsDtoCopyWithImpl<$Res>
    implements _$TeamPermissionsDtoCopyWith<$Res> {
  __$TeamPermissionsDtoCopyWithImpl(this._self, this._then);

  final _TeamPermissionsDto _self;
  final $Res Function(_TeamPermissionsDto) _then;

/// Create a copy of TeamPermissionsDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? canCreateRide = null,Object? canCreateTrip = null,Object? canCreateRoute = null,Object? canCreatePost = null,Object? canCreateAd = null,Object? canEditTeam = null,}) {
  return _then(_TeamPermissionsDto(
canCreateRide: null == canCreateRide ? _self.canCreateRide : canCreateRide // ignore: cast_nullable_to_non_nullable
as bool,canCreateTrip: null == canCreateTrip ? _self.canCreateTrip : canCreateTrip // ignore: cast_nullable_to_non_nullable
as bool,canCreateRoute: null == canCreateRoute ? _self.canCreateRoute : canCreateRoute // ignore: cast_nullable_to_non_nullable
as bool,canCreatePost: null == canCreatePost ? _self.canCreatePost : canCreatePost // ignore: cast_nullable_to_non_nullable
as bool,canCreateAd: null == canCreateAd ? _self.canCreateAd : canCreateAd // ignore: cast_nullable_to_non_nullable
as bool,canEditTeam: null == canEditTeam ? _self.canEditTeam : canEditTeam // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
