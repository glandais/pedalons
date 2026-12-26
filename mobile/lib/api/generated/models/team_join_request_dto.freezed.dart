// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'team_join_request_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$TeamJoinRequestDto {

/// Request ID (TSID)
 String get id;/// Who is asking
 PublicUserDto get user;/// When the request was sent
 String get createdAt;/// What they wrote, as plain text
 String? get message;
/// Create a copy of TeamJoinRequestDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$TeamJoinRequestDtoCopyWith<TeamJoinRequestDto> get copyWith => _$TeamJoinRequestDtoCopyWithImpl<TeamJoinRequestDto>(this as TeamJoinRequestDto, _$identity);

  /// Serializes this TeamJoinRequestDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as TeamJoinRequestDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is TeamJoinRequestDto&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.user, _this.user) || other.user == _this.user)&&(identical(other.createdAt, _this.createdAt) || other.createdAt == _this.createdAt)&&(identical(other.message, _this.message) || other.message == _this.message));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as TeamJoinRequestDto;
  return Object.hash(runtimeType,_this.id,_this.user,_this.createdAt,_this.message);
}

@override
String toString() {
  final _this = this as TeamJoinRequestDto;
  return 'TeamJoinRequestDto(id: ${_this.id}, user: ${_this.user}, createdAt: ${_this.createdAt}, message: ${_this.message})';
}


}

/// @nodoc
abstract mixin class $TeamJoinRequestDtoCopyWith<$Res>  {
  factory $TeamJoinRequestDtoCopyWith(TeamJoinRequestDto value, $Res Function(TeamJoinRequestDto) _then) = _$TeamJoinRequestDtoCopyWithImpl;
@useResult
$Res call({
 String id, PublicUserDto user, String createdAt, String? message
});


$PublicUserDtoCopyWith<$Res> get user;

}
/// @nodoc
class _$TeamJoinRequestDtoCopyWithImpl<$Res>
    implements $TeamJoinRequestDtoCopyWith<$Res> {
  _$TeamJoinRequestDtoCopyWithImpl(this._self, this._then);

  final TeamJoinRequestDto _self;
  final $Res Function(TeamJoinRequestDto) _then;

/// Create a copy of TeamJoinRequestDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? id = null,Object? user = null,Object? createdAt = null,Object? message = freezed,}) {
  return _then(TeamJoinRequestDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,user: null == user ? _self.user : user // ignore: cast_nullable_to_non_nullable
as PublicUserDto,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String,message: freezed == message ? _self.message : message // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}
/// Create a copy of TeamJoinRequestDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$PublicUserDtoCopyWith<$Res> get user {
  
  return $PublicUserDtoCopyWith<$Res>(_self.user, (value) {
    return _then(_self.copyWith(user: value));
  });
}
}


/// Adds pattern-matching-related methods to [TeamJoinRequestDto].
extension TeamJoinRequestDtoPatterns on TeamJoinRequestDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _TeamJoinRequestDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _TeamJoinRequestDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _TeamJoinRequestDto value)  $default,){
final _that = this;
switch (_that) {
case _TeamJoinRequestDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _TeamJoinRequestDto value)?  $default,){
final _that = this;
switch (_that) {
case _TeamJoinRequestDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String id,  PublicUserDto user,  String createdAt,  String? message)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _TeamJoinRequestDto() when $default != null:
return $default(_that.id,_that.user,_that.createdAt,_that.message);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String id,  PublicUserDto user,  String createdAt,  String? message)  $default,) {final _that = this;
switch (_that) {
case _TeamJoinRequestDto():
return $default(_that.id,_that.user,_that.createdAt,_that.message);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String id,  PublicUserDto user,  String createdAt,  String? message)?  $default,) {final _that = this;
switch (_that) {
case _TeamJoinRequestDto() when $default != null:
return $default(_that.id,_that.user,_that.createdAt,_that.message);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _TeamJoinRequestDto implements TeamJoinRequestDto {
  const _TeamJoinRequestDto({required this.id, required this.user, required this.createdAt, this.message});
  factory _TeamJoinRequestDto.fromJson(Map<String, dynamic> json) => _$TeamJoinRequestDtoFromJson(json);

/// Request ID (TSID)
@override final  String id;
/// Who is asking
@override final  PublicUserDto user;
/// When the request was sent
@override final  String createdAt;
/// What they wrote, as plain text
@override final  String? message;

/// Create a copy of TeamJoinRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$TeamJoinRequestDtoCopyWith<_TeamJoinRequestDto> get copyWith => __$TeamJoinRequestDtoCopyWithImpl<_TeamJoinRequestDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$TeamJoinRequestDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _TeamJoinRequestDto&&(identical(other.id, id) || other.id == id)&&(identical(other.user, user) || other.user == user)&&(identical(other.createdAt, createdAt) || other.createdAt == createdAt)&&(identical(other.message, message) || other.message == message));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,id,user,createdAt,message);
}

@override
String toString() {
    return 'TeamJoinRequestDto(id: $id, user: $user, createdAt: $createdAt, message: $message)';
}


}

/// @nodoc
abstract mixin class _$TeamJoinRequestDtoCopyWith<$Res> implements $TeamJoinRequestDtoCopyWith<$Res> {
  factory _$TeamJoinRequestDtoCopyWith(_TeamJoinRequestDto value, $Res Function(_TeamJoinRequestDto) _then) = __$TeamJoinRequestDtoCopyWithImpl;
@override @useResult
$Res call({
 String id, PublicUserDto user, String createdAt, String? message
});


@override $PublicUserDtoCopyWith<$Res> get user;

}
/// @nodoc
class __$TeamJoinRequestDtoCopyWithImpl<$Res>
    implements _$TeamJoinRequestDtoCopyWith<$Res> {
  __$TeamJoinRequestDtoCopyWithImpl(this._self, this._then);

  final _TeamJoinRequestDto _self;
  final $Res Function(_TeamJoinRequestDto) _then;

/// Create a copy of TeamJoinRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? id = null,Object? user = null,Object? createdAt = null,Object? message = freezed,}) {
  return _then(_TeamJoinRequestDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,user: null == user ? _self.user : user // ignore: cast_nullable_to_non_nullable
as PublicUserDto,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String,message: freezed == message ? _self.message : message // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

/// Create a copy of TeamJoinRequestDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$PublicUserDtoCopyWith<$Res> get user {
  
  return $PublicUserDtoCopyWith<$Res>(_self.user, (value) {
    return _then(_self.copyWith(user: value));
  });
}
}

// dart format on
