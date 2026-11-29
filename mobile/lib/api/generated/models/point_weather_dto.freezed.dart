// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'point_weather_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$PointWeatherDto {

/// The forecast at the point at the instant. OK and STALE carry conditions; UNAVAILABLE: the server has asked for it, read again a few seconds later; NOT_YET_AVAILABLE beyond seven days; OUT_OF_RANGE for an instant already past.
 DepartureWeatherDto get departure;/// The credit the forecast's licence asks for
 WeatherAttributionDto get attribution;/// For NOT_YET_AVAILABLE: when the forecast opens, seven days before the instant
 String? get availableFrom;
/// Create a copy of PointWeatherDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$PointWeatherDtoCopyWith<PointWeatherDto> get copyWith => _$PointWeatherDtoCopyWithImpl<PointWeatherDto>(this as PointWeatherDto, _$identity);

  /// Serializes this PointWeatherDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as PointWeatherDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is PointWeatherDto&&(identical(other.departure, _this.departure) || other.departure == _this.departure)&&(identical(other.attribution, _this.attribution) || other.attribution == _this.attribution)&&(identical(other.availableFrom, _this.availableFrom) || other.availableFrom == _this.availableFrom));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as PointWeatherDto;
  return Object.hash(runtimeType,_this.departure,_this.attribution,_this.availableFrom);
}

@override
String toString() {
  final _this = this as PointWeatherDto;
  return 'PointWeatherDto(departure: ${_this.departure}, attribution: ${_this.attribution}, availableFrom: ${_this.availableFrom})';
}


}

/// @nodoc
abstract mixin class $PointWeatherDtoCopyWith<$Res>  {
  factory $PointWeatherDtoCopyWith(PointWeatherDto value, $Res Function(PointWeatherDto) _then) = _$PointWeatherDtoCopyWithImpl;
@useResult
$Res call({
 DepartureWeatherDto departure, WeatherAttributionDto attribution, String? availableFrom
});


$DepartureWeatherDtoCopyWith<$Res> get departure;$WeatherAttributionDtoCopyWith<$Res> get attribution;

}
/// @nodoc
class _$PointWeatherDtoCopyWithImpl<$Res>
    implements $PointWeatherDtoCopyWith<$Res> {
  _$PointWeatherDtoCopyWithImpl(this._self, this._then);

  final PointWeatherDto _self;
  final $Res Function(PointWeatherDto) _then;

/// Create a copy of PointWeatherDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? departure = null,Object? attribution = null,Object? availableFrom = freezed,}) {
  return _then(PointWeatherDto(
departure: null == departure ? _self.departure : departure // ignore: cast_nullable_to_non_nullable
as DepartureWeatherDto,attribution: null == attribution ? _self.attribution : attribution // ignore: cast_nullable_to_non_nullable
as WeatherAttributionDto,availableFrom: freezed == availableFrom ? _self.availableFrom : availableFrom // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}
/// Create a copy of PointWeatherDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$DepartureWeatherDtoCopyWith<$Res> get departure {
  
  return $DepartureWeatherDtoCopyWith<$Res>(_self.departure, (value) {
    return _then(_self.copyWith(departure: value));
  });
}/// Create a copy of PointWeatherDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$WeatherAttributionDtoCopyWith<$Res> get attribution {
  
  return $WeatherAttributionDtoCopyWith<$Res>(_self.attribution, (value) {
    return _then(_self.copyWith(attribution: value));
  });
}
}


/// Adds pattern-matching-related methods to [PointWeatherDto].
extension PointWeatherDtoPatterns on PointWeatherDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _PointWeatherDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _PointWeatherDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _PointWeatherDto value)  $default,){
final _that = this;
switch (_that) {
case _PointWeatherDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _PointWeatherDto value)?  $default,){
final _that = this;
switch (_that) {
case _PointWeatherDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( DepartureWeatherDto departure,  WeatherAttributionDto attribution,  String? availableFrom)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _PointWeatherDto() when $default != null:
return $default(_that.departure,_that.attribution,_that.availableFrom);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( DepartureWeatherDto departure,  WeatherAttributionDto attribution,  String? availableFrom)  $default,) {final _that = this;
switch (_that) {
case _PointWeatherDto():
return $default(_that.departure,_that.attribution,_that.availableFrom);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( DepartureWeatherDto departure,  WeatherAttributionDto attribution,  String? availableFrom)?  $default,) {final _that = this;
switch (_that) {
case _PointWeatherDto() when $default != null:
return $default(_that.departure,_that.attribution,_that.availableFrom);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _PointWeatherDto implements PointWeatherDto {
  const _PointWeatherDto({required this.departure, required this.attribution, this.availableFrom});
  factory _PointWeatherDto.fromJson(Map<String, dynamic> json) => _$PointWeatherDtoFromJson(json);

/// The forecast at the point at the instant. OK and STALE carry conditions; UNAVAILABLE: the server has asked for it, read again a few seconds later; NOT_YET_AVAILABLE beyond seven days; OUT_OF_RANGE for an instant already past.
@override final  DepartureWeatherDto departure;
/// The credit the forecast's licence asks for
@override final  WeatherAttributionDto attribution;
/// For NOT_YET_AVAILABLE: when the forecast opens, seven days before the instant
@override final  String? availableFrom;

/// Create a copy of PointWeatherDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$PointWeatherDtoCopyWith<_PointWeatherDto> get copyWith => __$PointWeatherDtoCopyWithImpl<_PointWeatherDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$PointWeatherDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _PointWeatherDto&&(identical(other.departure, departure) || other.departure == departure)&&(identical(other.attribution, attribution) || other.attribution == attribution)&&(identical(other.availableFrom, availableFrom) || other.availableFrom == availableFrom));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,departure,attribution,availableFrom);
}

@override
String toString() {
    return 'PointWeatherDto(departure: $departure, attribution: $attribution, availableFrom: $availableFrom)';
}


}

/// @nodoc
abstract mixin class _$PointWeatherDtoCopyWith<$Res> implements $PointWeatherDtoCopyWith<$Res> {
  factory _$PointWeatherDtoCopyWith(_PointWeatherDto value, $Res Function(_PointWeatherDto) _then) = __$PointWeatherDtoCopyWithImpl;
@override @useResult
$Res call({
 DepartureWeatherDto departure, WeatherAttributionDto attribution, String? availableFrom
});


@override $DepartureWeatherDtoCopyWith<$Res> get departure;@override $WeatherAttributionDtoCopyWith<$Res> get attribution;

}
/// @nodoc
class __$PointWeatherDtoCopyWithImpl<$Res>
    implements _$PointWeatherDtoCopyWith<$Res> {
  __$PointWeatherDtoCopyWithImpl(this._self, this._then);

  final _PointWeatherDto _self;
  final $Res Function(_PointWeatherDto) _then;

/// Create a copy of PointWeatherDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? departure = null,Object? attribution = null,Object? availableFrom = freezed,}) {
  return _then(_PointWeatherDto(
departure: null == departure ? _self.departure : departure // ignore: cast_nullable_to_non_nullable
as DepartureWeatherDto,attribution: null == attribution ? _self.attribution : attribution // ignore: cast_nullable_to_non_nullable
as WeatherAttributionDto,availableFrom: freezed == availableFrom ? _self.availableFrom : availableFrom // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

/// Create a copy of PointWeatherDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$DepartureWeatherDtoCopyWith<$Res> get departure {
  
  return $DepartureWeatherDtoCopyWith<$Res>(_self.departure, (value) {
    return _then(_self.copyWith(departure: value));
  });
}/// Create a copy of PointWeatherDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$WeatherAttributionDtoCopyWith<$Res> get attribution {
  
  return $WeatherAttributionDtoCopyWith<$Res>(_self.attribution, (value) {
    return _then(_self.copyWith(attribution: value));
  });
}
}

// dart format on
