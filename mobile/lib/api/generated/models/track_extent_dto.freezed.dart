// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'track_extent_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$TrackExtentDto {

/// Fraction of the side, in ]0, 1]
 double get width;/// Fraction of the side, in ]0, 1]
 double get height;
/// Create a copy of TrackExtentDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$TrackExtentDtoCopyWith<TrackExtentDto> get copyWith => _$TrackExtentDtoCopyWithImpl<TrackExtentDto>(this as TrackExtentDto, _$identity);

  /// Serializes this TrackExtentDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as TrackExtentDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is TrackExtentDto&&(identical(other.width, _this.width) || other.width == _this.width)&&(identical(other.height, _this.height) || other.height == _this.height));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as TrackExtentDto;
  return Object.hash(runtimeType,_this.width,_this.height);
}

@override
String toString() {
  final _this = this as TrackExtentDto;
  return 'TrackExtentDto(width: ${_this.width}, height: ${_this.height})';
}


}

/// @nodoc
abstract mixin class $TrackExtentDtoCopyWith<$Res>  {
  factory $TrackExtentDtoCopyWith(TrackExtentDto value, $Res Function(TrackExtentDto) _then) = _$TrackExtentDtoCopyWithImpl;
@useResult
$Res call({
 double width, double height
});




}
/// @nodoc
class _$TrackExtentDtoCopyWithImpl<$Res>
    implements $TrackExtentDtoCopyWith<$Res> {
  _$TrackExtentDtoCopyWithImpl(this._self, this._then);

  final TrackExtentDto _self;
  final $Res Function(TrackExtentDto) _then;

/// Create a copy of TrackExtentDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? width = null,Object? height = null,}) {
  return _then(TrackExtentDto(
width: null == width ? _self.width : width // ignore: cast_nullable_to_non_nullable
as double,height: null == height ? _self.height : height // ignore: cast_nullable_to_non_nullable
as double,
  ));
}

}


/// Adds pattern-matching-related methods to [TrackExtentDto].
extension TrackExtentDtoPatterns on TrackExtentDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _TrackExtentDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _TrackExtentDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _TrackExtentDto value)  $default,){
final _that = this;
switch (_that) {
case _TrackExtentDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _TrackExtentDto value)?  $default,){
final _that = this;
switch (_that) {
case _TrackExtentDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( double width,  double height)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _TrackExtentDto() when $default != null:
return $default(_that.width,_that.height);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( double width,  double height)  $default,) {final _that = this;
switch (_that) {
case _TrackExtentDto():
return $default(_that.width,_that.height);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( double width,  double height)?  $default,) {final _that = this;
switch (_that) {
case _TrackExtentDto() when $default != null:
return $default(_that.width,_that.height);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _TrackExtentDto implements TrackExtentDto {
  const _TrackExtentDto({required this.width, required this.height});
  factory _TrackExtentDto.fromJson(Map<String, dynamic> json) => _$TrackExtentDtoFromJson(json);

/// Fraction of the side, in ]0, 1]
@override final  double width;
/// Fraction of the side, in ]0, 1]
@override final  double height;

/// Create a copy of TrackExtentDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$TrackExtentDtoCopyWith<_TrackExtentDto> get copyWith => __$TrackExtentDtoCopyWithImpl<_TrackExtentDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$TrackExtentDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _TrackExtentDto&&(identical(other.width, width) || other.width == width)&&(identical(other.height, height) || other.height == height));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,width,height);
}

@override
String toString() {
    return 'TrackExtentDto(width: $width, height: $height)';
}


}

/// @nodoc
abstract mixin class _$TrackExtentDtoCopyWith<$Res> implements $TrackExtentDtoCopyWith<$Res> {
  factory _$TrackExtentDtoCopyWith(_TrackExtentDto value, $Res Function(_TrackExtentDto) _then) = __$TrackExtentDtoCopyWithImpl;
@override @useResult
$Res call({
 double width, double height
});




}
/// @nodoc
class __$TrackExtentDtoCopyWithImpl<$Res>
    implements _$TrackExtentDtoCopyWith<$Res> {
  __$TrackExtentDtoCopyWithImpl(this._self, this._then);

  final _TrackExtentDto _self;
  final $Res Function(_TrackExtentDto) _then;

/// Create a copy of TrackExtentDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? width = null,Object? height = null,}) {
  return _then(_TrackExtentDto(
width: null == width ? _self.width : width // ignore: cast_nullable_to_non_nullable
as double,height: null == height ? _self.height : height // ignore: cast_nullable_to_non_nullable
as double,
  ));
}


}

// dart format on
