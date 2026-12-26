// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'roll_call_window_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RollCallWindowDto {

/// When the roll call opens
 String get opensAt;/// When the roll call closes
 String get closesAt;
/// Create a copy of RollCallWindowDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RollCallWindowDtoCopyWith<RollCallWindowDto> get copyWith => _$RollCallWindowDtoCopyWithImpl<RollCallWindowDto>(this as RollCallWindowDto, _$identity);

  /// Serializes this RollCallWindowDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RollCallWindowDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RollCallWindowDto&&(identical(other.opensAt, _this.opensAt) || other.opensAt == _this.opensAt)&&(identical(other.closesAt, _this.closesAt) || other.closesAt == _this.closesAt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RollCallWindowDto;
  return Object.hash(runtimeType,_this.opensAt,_this.closesAt);
}

@override
String toString() {
  final _this = this as RollCallWindowDto;
  return 'RollCallWindowDto(opensAt: ${_this.opensAt}, closesAt: ${_this.closesAt})';
}


}

/// @nodoc
abstract mixin class $RollCallWindowDtoCopyWith<$Res>  {
  factory $RollCallWindowDtoCopyWith(RollCallWindowDto value, $Res Function(RollCallWindowDto) _then) = _$RollCallWindowDtoCopyWithImpl;
@useResult
$Res call({
 String opensAt, String closesAt
});




}
/// @nodoc
class _$RollCallWindowDtoCopyWithImpl<$Res>
    implements $RollCallWindowDtoCopyWith<$Res> {
  _$RollCallWindowDtoCopyWithImpl(this._self, this._then);

  final RollCallWindowDto _self;
  final $Res Function(RollCallWindowDto) _then;

/// Create a copy of RollCallWindowDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? opensAt = null,Object? closesAt = null,}) {
  return _then(RollCallWindowDto(
opensAt: null == opensAt ? _self.opensAt : opensAt // ignore: cast_nullable_to_non_nullable
as String,closesAt: null == closesAt ? _self.closesAt : closesAt // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [RollCallWindowDto].
extension RollCallWindowDtoPatterns on RollCallWindowDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RollCallWindowDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RollCallWindowDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RollCallWindowDto value)  $default,){
final _that = this;
switch (_that) {
case _RollCallWindowDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RollCallWindowDto value)?  $default,){
final _that = this;
switch (_that) {
case _RollCallWindowDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String opensAt,  String closesAt)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RollCallWindowDto() when $default != null:
return $default(_that.opensAt,_that.closesAt);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String opensAt,  String closesAt)  $default,) {final _that = this;
switch (_that) {
case _RollCallWindowDto():
return $default(_that.opensAt,_that.closesAt);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String opensAt,  String closesAt)?  $default,) {final _that = this;
switch (_that) {
case _RollCallWindowDto() when $default != null:
return $default(_that.opensAt,_that.closesAt);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RollCallWindowDto implements RollCallWindowDto {
  const _RollCallWindowDto({required this.opensAt, required this.closesAt});
  factory _RollCallWindowDto.fromJson(Map<String, dynamic> json) => _$RollCallWindowDtoFromJson(json);

/// When the roll call opens
@override final  String opensAt;
/// When the roll call closes
@override final  String closesAt;

/// Create a copy of RollCallWindowDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RollCallWindowDtoCopyWith<_RollCallWindowDto> get copyWith => __$RollCallWindowDtoCopyWithImpl<_RollCallWindowDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RollCallWindowDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RollCallWindowDto&&(identical(other.opensAt, opensAt) || other.opensAt == opensAt)&&(identical(other.closesAt, closesAt) || other.closesAt == closesAt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,opensAt,closesAt);
}

@override
String toString() {
    return 'RollCallWindowDto(opensAt: $opensAt, closesAt: $closesAt)';
}


}

/// @nodoc
abstract mixin class _$RollCallWindowDtoCopyWith<$Res> implements $RollCallWindowDtoCopyWith<$Res> {
  factory _$RollCallWindowDtoCopyWith(_RollCallWindowDto value, $Res Function(_RollCallWindowDto) _then) = __$RollCallWindowDtoCopyWithImpl;
@override @useResult
$Res call({
 String opensAt, String closesAt
});




}
/// @nodoc
class __$RollCallWindowDtoCopyWithImpl<$Res>
    implements _$RollCallWindowDtoCopyWith<$Res> {
  __$RollCallWindowDtoCopyWithImpl(this._self, this._then);

  final _RollCallWindowDto _self;
  final $Res Function(_RollCallWindowDto) _then;

/// Create a copy of RollCallWindowDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? opensAt = null,Object? closesAt = null,}) {
  return _then(_RollCallWindowDto(
opensAt: null == opensAt ? _self.opensAt : opensAt // ignore: cast_nullable_to_non_nullable
as String,closesAt: null == closesAt ? _self.closesAt : closesAt // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
