// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'android_beta_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$AndroidBetaDto {

/// Whether they asked to join it
 bool get signedUp;
/// Create a copy of AndroidBetaDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$AndroidBetaDtoCopyWith<AndroidBetaDto> get copyWith => _$AndroidBetaDtoCopyWithImpl<AndroidBetaDto>(this as AndroidBetaDto, _$identity);

  /// Serializes this AndroidBetaDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as AndroidBetaDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is AndroidBetaDto&&(identical(other.signedUp, _this.signedUp) || other.signedUp == _this.signedUp));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as AndroidBetaDto;
  return Object.hash(runtimeType,_this.signedUp);
}

@override
String toString() {
  final _this = this as AndroidBetaDto;
  return 'AndroidBetaDto(signedUp: ${_this.signedUp})';
}


}

/// @nodoc
abstract mixin class $AndroidBetaDtoCopyWith<$Res>  {
  factory $AndroidBetaDtoCopyWith(AndroidBetaDto value, $Res Function(AndroidBetaDto) _then) = _$AndroidBetaDtoCopyWithImpl;
@useResult
$Res call({
 bool signedUp
});




}
/// @nodoc
class _$AndroidBetaDtoCopyWithImpl<$Res>
    implements $AndroidBetaDtoCopyWith<$Res> {
  _$AndroidBetaDtoCopyWithImpl(this._self, this._then);

  final AndroidBetaDto _self;
  final $Res Function(AndroidBetaDto) _then;

/// Create a copy of AndroidBetaDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? signedUp = null,}) {
  return _then(AndroidBetaDto(
signedUp: null == signedUp ? _self.signedUp : signedUp // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [AndroidBetaDto].
extension AndroidBetaDtoPatterns on AndroidBetaDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _AndroidBetaDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _AndroidBetaDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _AndroidBetaDto value)  $default,){
final _that = this;
switch (_that) {
case _AndroidBetaDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _AndroidBetaDto value)?  $default,){
final _that = this;
switch (_that) {
case _AndroidBetaDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( bool signedUp)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _AndroidBetaDto() when $default != null:
return $default(_that.signedUp);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( bool signedUp)  $default,) {final _that = this;
switch (_that) {
case _AndroidBetaDto():
return $default(_that.signedUp);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( bool signedUp)?  $default,) {final _that = this;
switch (_that) {
case _AndroidBetaDto() when $default != null:
return $default(_that.signedUp);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _AndroidBetaDto implements AndroidBetaDto {
  const _AndroidBetaDto({required this.signedUp});
  factory _AndroidBetaDto.fromJson(Map<String, dynamic> json) => _$AndroidBetaDtoFromJson(json);

/// Whether they asked to join it
@override final  bool signedUp;

/// Create a copy of AndroidBetaDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$AndroidBetaDtoCopyWith<_AndroidBetaDto> get copyWith => __$AndroidBetaDtoCopyWithImpl<_AndroidBetaDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$AndroidBetaDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _AndroidBetaDto&&(identical(other.signedUp, signedUp) || other.signedUp == signedUp));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,signedUp);
}

@override
String toString() {
    return 'AndroidBetaDto(signedUp: $signedUp)';
}


}

/// @nodoc
abstract mixin class _$AndroidBetaDtoCopyWith<$Res> implements $AndroidBetaDtoCopyWith<$Res> {
  factory _$AndroidBetaDtoCopyWith(_AndroidBetaDto value, $Res Function(_AndroidBetaDto) _then) = __$AndroidBetaDtoCopyWithImpl;
@override @useResult
$Res call({
 bool signedUp
});




}
/// @nodoc
class __$AndroidBetaDtoCopyWithImpl<$Res>
    implements _$AndroidBetaDtoCopyWith<$Res> {
  __$AndroidBetaDtoCopyWithImpl(this._self, this._then);

  final _AndroidBetaDto _self;
  final $Res Function(_AndroidBetaDto) _then;

/// Create a copy of AndroidBetaDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? signedUp = null,}) {
  return _then(_AndroidBetaDto(
signedUp: null == signedUp ? _self.signedUp : signedUp // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
