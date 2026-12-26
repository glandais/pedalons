// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'roll_call_person_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RollCallPersonDto {

/// The person
 PublicUserDto get user;/// Whether they are ticked as there
 bool get present;
/// Create a copy of RollCallPersonDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RollCallPersonDtoCopyWith<RollCallPersonDto> get copyWith => _$RollCallPersonDtoCopyWithImpl<RollCallPersonDto>(this as RollCallPersonDto, _$identity);

  /// Serializes this RollCallPersonDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RollCallPersonDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RollCallPersonDto&&(identical(other.user, _this.user) || other.user == _this.user)&&(identical(other.present, _this.present) || other.present == _this.present));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RollCallPersonDto;
  return Object.hash(runtimeType,_this.user,_this.present);
}

@override
String toString() {
  final _this = this as RollCallPersonDto;
  return 'RollCallPersonDto(user: ${_this.user}, present: ${_this.present})';
}


}

/// @nodoc
abstract mixin class $RollCallPersonDtoCopyWith<$Res>  {
  factory $RollCallPersonDtoCopyWith(RollCallPersonDto value, $Res Function(RollCallPersonDto) _then) = _$RollCallPersonDtoCopyWithImpl;
@useResult
$Res call({
 PublicUserDto user, bool present
});


$PublicUserDtoCopyWith<$Res> get user;

}
/// @nodoc
class _$RollCallPersonDtoCopyWithImpl<$Res>
    implements $RollCallPersonDtoCopyWith<$Res> {
  _$RollCallPersonDtoCopyWithImpl(this._self, this._then);

  final RollCallPersonDto _self;
  final $Res Function(RollCallPersonDto) _then;

/// Create a copy of RollCallPersonDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? user = null,Object? present = null,}) {
  return _then(RollCallPersonDto(
user: null == user ? _self.user : user // ignore: cast_nullable_to_non_nullable
as PublicUserDto,present: null == present ? _self.present : present // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}
/// Create a copy of RollCallPersonDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$PublicUserDtoCopyWith<$Res> get user {
  
  return $PublicUserDtoCopyWith<$Res>(_self.user, (value) {
    return _then(_self.copyWith(user: value));
  });
}
}


/// Adds pattern-matching-related methods to [RollCallPersonDto].
extension RollCallPersonDtoPatterns on RollCallPersonDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RollCallPersonDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RollCallPersonDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RollCallPersonDto value)  $default,){
final _that = this;
switch (_that) {
case _RollCallPersonDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RollCallPersonDto value)?  $default,){
final _that = this;
switch (_that) {
case _RollCallPersonDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( PublicUserDto user,  bool present)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RollCallPersonDto() when $default != null:
return $default(_that.user,_that.present);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( PublicUserDto user,  bool present)  $default,) {final _that = this;
switch (_that) {
case _RollCallPersonDto():
return $default(_that.user,_that.present);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( PublicUserDto user,  bool present)?  $default,) {final _that = this;
switch (_that) {
case _RollCallPersonDto() when $default != null:
return $default(_that.user,_that.present);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RollCallPersonDto implements RollCallPersonDto {
  const _RollCallPersonDto({required this.user, required this.present});
  factory _RollCallPersonDto.fromJson(Map<String, dynamic> json) => _$RollCallPersonDtoFromJson(json);

/// The person
@override final  PublicUserDto user;
/// Whether they are ticked as there
@override final  bool present;

/// Create a copy of RollCallPersonDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RollCallPersonDtoCopyWith<_RollCallPersonDto> get copyWith => __$RollCallPersonDtoCopyWithImpl<_RollCallPersonDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RollCallPersonDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RollCallPersonDto&&(identical(other.user, user) || other.user == user)&&(identical(other.present, present) || other.present == present));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,user,present);
}

@override
String toString() {
    return 'RollCallPersonDto(user: $user, present: $present)';
}


}

/// @nodoc
abstract mixin class _$RollCallPersonDtoCopyWith<$Res> implements $RollCallPersonDtoCopyWith<$Res> {
  factory _$RollCallPersonDtoCopyWith(_RollCallPersonDto value, $Res Function(_RollCallPersonDto) _then) = __$RollCallPersonDtoCopyWithImpl;
@override @useResult
$Res call({
 PublicUserDto user, bool present
});


@override $PublicUserDtoCopyWith<$Res> get user;

}
/// @nodoc
class __$RollCallPersonDtoCopyWithImpl<$Res>
    implements _$RollCallPersonDtoCopyWith<$Res> {
  __$RollCallPersonDtoCopyWithImpl(this._self, this._then);

  final _RollCallPersonDto _self;
  final $Res Function(_RollCallPersonDto) _then;

/// Create a copy of RollCallPersonDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? user = null,Object? present = null,}) {
  return _then(_RollCallPersonDto(
user: null == user ? _self.user : user // ignore: cast_nullable_to_non_nullable
as PublicUserDto,present: null == present ? _self.present : present // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

/// Create a copy of RollCallPersonDto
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
