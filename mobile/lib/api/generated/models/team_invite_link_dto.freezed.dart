// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'team_invite_link_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$TeamInviteLinkDto {

/// Whether the team has a usable link
 bool get active;/// The link to share. Whoever holds it can join the team
 String? get url;/// When the link stops working
 String? get expiresAt;
/// Create a copy of TeamInviteLinkDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$TeamInviteLinkDtoCopyWith<TeamInviteLinkDto> get copyWith => _$TeamInviteLinkDtoCopyWithImpl<TeamInviteLinkDto>(this as TeamInviteLinkDto, _$identity);

  /// Serializes this TeamInviteLinkDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as TeamInviteLinkDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is TeamInviteLinkDto&&(identical(other.active, _this.active) || other.active == _this.active)&&(identical(other.url, _this.url) || other.url == _this.url)&&(identical(other.expiresAt, _this.expiresAt) || other.expiresAt == _this.expiresAt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as TeamInviteLinkDto;
  return Object.hash(runtimeType,_this.active,_this.url,_this.expiresAt);
}

@override
String toString() {
  final _this = this as TeamInviteLinkDto;
  return 'TeamInviteLinkDto(active: ${_this.active}, url: ${_this.url}, expiresAt: ${_this.expiresAt})';
}


}

/// @nodoc
abstract mixin class $TeamInviteLinkDtoCopyWith<$Res>  {
  factory $TeamInviteLinkDtoCopyWith(TeamInviteLinkDto value, $Res Function(TeamInviteLinkDto) _then) = _$TeamInviteLinkDtoCopyWithImpl;
@useResult
$Res call({
 bool active, String? url, String? expiresAt
});




}
/// @nodoc
class _$TeamInviteLinkDtoCopyWithImpl<$Res>
    implements $TeamInviteLinkDtoCopyWith<$Res> {
  _$TeamInviteLinkDtoCopyWithImpl(this._self, this._then);

  final TeamInviteLinkDto _self;
  final $Res Function(TeamInviteLinkDto) _then;

/// Create a copy of TeamInviteLinkDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? active = null,Object? url = freezed,Object? expiresAt = freezed,}) {
  return _then(TeamInviteLinkDto(
active: null == active ? _self.active : active // ignore: cast_nullable_to_non_nullable
as bool,url: freezed == url ? _self.url : url // ignore: cast_nullable_to_non_nullable
as String?,expiresAt: freezed == expiresAt ? _self.expiresAt : expiresAt // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [TeamInviteLinkDto].
extension TeamInviteLinkDtoPatterns on TeamInviteLinkDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _TeamInviteLinkDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _TeamInviteLinkDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _TeamInviteLinkDto value)  $default,){
final _that = this;
switch (_that) {
case _TeamInviteLinkDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _TeamInviteLinkDto value)?  $default,){
final _that = this;
switch (_that) {
case _TeamInviteLinkDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( bool active,  String? url,  String? expiresAt)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _TeamInviteLinkDto() when $default != null:
return $default(_that.active,_that.url,_that.expiresAt);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( bool active,  String? url,  String? expiresAt)  $default,) {final _that = this;
switch (_that) {
case _TeamInviteLinkDto():
return $default(_that.active,_that.url,_that.expiresAt);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( bool active,  String? url,  String? expiresAt)?  $default,) {final _that = this;
switch (_that) {
case _TeamInviteLinkDto() when $default != null:
return $default(_that.active,_that.url,_that.expiresAt);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _TeamInviteLinkDto implements TeamInviteLinkDto {
  const _TeamInviteLinkDto({required this.active, this.url, this.expiresAt});
  factory _TeamInviteLinkDto.fromJson(Map<String, dynamic> json) => _$TeamInviteLinkDtoFromJson(json);

/// Whether the team has a usable link
@override final  bool active;
/// The link to share. Whoever holds it can join the team
@override final  String? url;
/// When the link stops working
@override final  String? expiresAt;

/// Create a copy of TeamInviteLinkDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$TeamInviteLinkDtoCopyWith<_TeamInviteLinkDto> get copyWith => __$TeamInviteLinkDtoCopyWithImpl<_TeamInviteLinkDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$TeamInviteLinkDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _TeamInviteLinkDto&&(identical(other.active, active) || other.active == active)&&(identical(other.url, url) || other.url == url)&&(identical(other.expiresAt, expiresAt) || other.expiresAt == expiresAt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,active,url,expiresAt);
}

@override
String toString() {
    return 'TeamInviteLinkDto(active: $active, url: $url, expiresAt: $expiresAt)';
}


}

/// @nodoc
abstract mixin class _$TeamInviteLinkDtoCopyWith<$Res> implements $TeamInviteLinkDtoCopyWith<$Res> {
  factory _$TeamInviteLinkDtoCopyWith(_TeamInviteLinkDto value, $Res Function(_TeamInviteLinkDto) _then) = __$TeamInviteLinkDtoCopyWithImpl;
@override @useResult
$Res call({
 bool active, String? url, String? expiresAt
});




}
/// @nodoc
class __$TeamInviteLinkDtoCopyWithImpl<$Res>
    implements _$TeamInviteLinkDtoCopyWith<$Res> {
  __$TeamInviteLinkDtoCopyWithImpl(this._self, this._then);

  final _TeamInviteLinkDto _self;
  final $Res Function(_TeamInviteLinkDto) _then;

/// Create a copy of TeamInviteLinkDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? active = null,Object? url = freezed,Object? expiresAt = freezed,}) {
  return _then(_TeamInviteLinkDto(
active: null == active ? _self.active : active // ignore: cast_nullable_to_non_nullable
as bool,url: freezed == url ? _self.url : url // ignore: cast_nullable_to_non_nullable
as String?,expiresAt: freezed == expiresAt ? _self.expiresAt : expiresAt // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
