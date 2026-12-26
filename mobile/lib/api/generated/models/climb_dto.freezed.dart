// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'climb_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ClimbDto {

/// Start distance from route start in meters
 int get startDistance;/// End distance from route start in meters
 int get endDistance;/// Elevation gain in meters
 int get elevationGain;/// Average gradient percentage
 num get averageGradient;/// Maximum gradient percentage: the steepest grade of the track within the climb, each read over about 300 m (150 m on either side), or the steepest of its parts when that is higher, as on a climb shorter than those 300 m
 num get maxGradient;/// Gradient segments making up the climb
 List<ClimbPartDto> get parts;/// Climb category, from the length in meters times the average gradient in percent: CAT4 from 8000, CAT3 from 16000, CAT2 from 32000, CAT1 from 64000, HC from 80000. Null below 8000: the climb is listed without a category.
 String? get category;/// Name of the climb: the route waypoint lying near its top (within 300 m), a SUMMIT one first, never a WATER, SUPPLY, TOILETS, DANGER, BIKE_SHOP, REGROUP or SPLIT one; otherwise the OpenStreetMap pass, saddle or peak at its top, as named there, or a pass on the road within a kilometre ahead of the top and at its elevation; otherwise the town or village the climb ends in (within 300 m of the top, at its elevation), as "Côte de X" under 300 m of gain and "Montée de X" above (© OpenStreetMap contributors, ODbL). Null when none: clients then number the climb ("Climb N"). Never a hamlet, a ski resort or a place below or above the top.
 String? get name;/// Where name comes from: WAYPOINT, a point the route's author put near the top; OSM, the OpenStreetMap pass, saddle, peak, town or village at the top. Null when name is.
 String? get nameSource;/// The bare place name behind name, as OpenStreetMap gives it (article included: "Le Moucherotte"), so that a client words the climb in its own language ("Climb to Le Moucherotte"). Set only when the backend built the French prefix of name ("Côte de X", "Montée du X"); null for a waypoint, a pass or any name used as is, and when name is. name stays as is for older clients.
 String? get namePlace;/// The kind of climb of name: COTE ("Côte de X", under 300 m of gain) or MONTEE ("Montée de X"). Set exactly when namePlace is.
 String? get nameKind;
/// Create a copy of ClimbDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ClimbDtoCopyWith<ClimbDto> get copyWith => _$ClimbDtoCopyWithImpl<ClimbDto>(this as ClimbDto, _$identity);

  /// Serializes this ClimbDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ClimbDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ClimbDto&&(identical(other.startDistance, _this.startDistance) || other.startDistance == _this.startDistance)&&(identical(other.endDistance, _this.endDistance) || other.endDistance == _this.endDistance)&&(identical(other.elevationGain, _this.elevationGain) || other.elevationGain == _this.elevationGain)&&(identical(other.averageGradient, _this.averageGradient) || other.averageGradient == _this.averageGradient)&&(identical(other.maxGradient, _this.maxGradient) || other.maxGradient == _this.maxGradient)&&const DeepCollectionEquality().equals(other.parts, _this.parts)&&(identical(other.category, _this.category) || other.category == _this.category)&&(identical(other.name, _this.name) || other.name == _this.name)&&(identical(other.nameSource, _this.nameSource) || other.nameSource == _this.nameSource)&&(identical(other.namePlace, _this.namePlace) || other.namePlace == _this.namePlace)&&(identical(other.nameKind, _this.nameKind) || other.nameKind == _this.nameKind));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ClimbDto;
  return Object.hash(runtimeType,_this.startDistance,_this.endDistance,_this.elevationGain,_this.averageGradient,_this.maxGradient,const DeepCollectionEquality().hash(_this.parts),_this.category,_this.name,_this.nameSource,_this.namePlace,_this.nameKind);
}

@override
String toString() {
  final _this = this as ClimbDto;
  return 'ClimbDto(startDistance: ${_this.startDistance}, endDistance: ${_this.endDistance}, elevationGain: ${_this.elevationGain}, averageGradient: ${_this.averageGradient}, maxGradient: ${_this.maxGradient}, parts: ${_this.parts}, category: ${_this.category}, name: ${_this.name}, nameSource: ${_this.nameSource}, namePlace: ${_this.namePlace}, nameKind: ${_this.nameKind})';
}


}

/// @nodoc
abstract mixin class $ClimbDtoCopyWith<$Res>  {
  factory $ClimbDtoCopyWith(ClimbDto value, $Res Function(ClimbDto) _then) = _$ClimbDtoCopyWithImpl;
@useResult
$Res call({
 int startDistance, int endDistance, int elevationGain, num averageGradient, num maxGradient, List<ClimbPartDto> parts, String? category, String? name, String? nameSource, String? namePlace, String? nameKind
});




}
/// @nodoc
class _$ClimbDtoCopyWithImpl<$Res>
    implements $ClimbDtoCopyWith<$Res> {
  _$ClimbDtoCopyWithImpl(this._self, this._then);

  final ClimbDto _self;
  final $Res Function(ClimbDto) _then;

/// Create a copy of ClimbDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? startDistance = null,Object? endDistance = null,Object? elevationGain = null,Object? averageGradient = null,Object? maxGradient = null,Object? parts = null,Object? category = freezed,Object? name = freezed,Object? nameSource = freezed,Object? namePlace = freezed,Object? nameKind = freezed,}) {
  return _then(ClimbDto(
startDistance: null == startDistance ? _self.startDistance : startDistance // ignore: cast_nullable_to_non_nullable
as int,endDistance: null == endDistance ? _self.endDistance : endDistance // ignore: cast_nullable_to_non_nullable
as int,elevationGain: null == elevationGain ? _self.elevationGain : elevationGain // ignore: cast_nullable_to_non_nullable
as int,averageGradient: null == averageGradient ? _self.averageGradient : averageGradient // ignore: cast_nullable_to_non_nullable
as num,maxGradient: null == maxGradient ? _self.maxGradient : maxGradient // ignore: cast_nullable_to_non_nullable
as num,parts: null == parts ? _self.parts : parts // ignore: cast_nullable_to_non_nullable
as List<ClimbPartDto>,category: freezed == category ? _self.category : category // ignore: cast_nullable_to_non_nullable
as String?,name: freezed == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String?,nameSource: freezed == nameSource ? _self.nameSource : nameSource // ignore: cast_nullable_to_non_nullable
as String?,namePlace: freezed == namePlace ? _self.namePlace : namePlace // ignore: cast_nullable_to_non_nullable
as String?,nameKind: freezed == nameKind ? _self.nameKind : nameKind // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [ClimbDto].
extension ClimbDtoPatterns on ClimbDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ClimbDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ClimbDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ClimbDto value)  $default,){
final _that = this;
switch (_that) {
case _ClimbDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ClimbDto value)?  $default,){
final _that = this;
switch (_that) {
case _ClimbDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( int startDistance,  int endDistance,  int elevationGain,  num averageGradient,  num maxGradient,  List<ClimbPartDto> parts,  String? category,  String? name,  String? nameSource,  String? namePlace,  String? nameKind)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ClimbDto() when $default != null:
return $default(_that.startDistance,_that.endDistance,_that.elevationGain,_that.averageGradient,_that.maxGradient,_that.parts,_that.category,_that.name,_that.nameSource,_that.namePlace,_that.nameKind);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( int startDistance,  int endDistance,  int elevationGain,  num averageGradient,  num maxGradient,  List<ClimbPartDto> parts,  String? category,  String? name,  String? nameSource,  String? namePlace,  String? nameKind)  $default,) {final _that = this;
switch (_that) {
case _ClimbDto():
return $default(_that.startDistance,_that.endDistance,_that.elevationGain,_that.averageGradient,_that.maxGradient,_that.parts,_that.category,_that.name,_that.nameSource,_that.namePlace,_that.nameKind);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( int startDistance,  int endDistance,  int elevationGain,  num averageGradient,  num maxGradient,  List<ClimbPartDto> parts,  String? category,  String? name,  String? nameSource,  String? namePlace,  String? nameKind)?  $default,) {final _that = this;
switch (_that) {
case _ClimbDto() when $default != null:
return $default(_that.startDistance,_that.endDistance,_that.elevationGain,_that.averageGradient,_that.maxGradient,_that.parts,_that.category,_that.name,_that.nameSource,_that.namePlace,_that.nameKind);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ClimbDto implements ClimbDto {
  const _ClimbDto({required this.startDistance, required this.endDistance, required this.elevationGain, required this.averageGradient, required this.maxGradient, required  List<ClimbPartDto> parts, this.category, this.name, this.nameSource, this.namePlace, this.nameKind}): _parts = parts;
  factory _ClimbDto.fromJson(Map<String, dynamic> json) => _$ClimbDtoFromJson(json);

/// Start distance from route start in meters
@override final  int startDistance;
/// End distance from route start in meters
@override final  int endDistance;
/// Elevation gain in meters
@override final  int elevationGain;
/// Average gradient percentage
@override final  num averageGradient;
/// Maximum gradient percentage: the steepest grade of the track within the climb, each read over about 300 m (150 m on either side), or the steepest of its parts when that is higher, as on a climb shorter than those 300 m
@override final  num maxGradient;
/// Gradient segments making up the climb
 final  List<ClimbPartDto> _parts;
/// Gradient segments making up the climb
@override List<ClimbPartDto> get parts {
  if (_parts is EqualUnmodifiableListView) return _parts;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_parts);
}

/// Climb category, from the length in meters times the average gradient in percent: CAT4 from 8000, CAT3 from 16000, CAT2 from 32000, CAT1 from 64000, HC from 80000. Null below 8000: the climb is listed without a category.
@override final  String? category;
/// Name of the climb: the route waypoint lying near its top (within 300 m), a SUMMIT one first, never a WATER, SUPPLY, TOILETS, DANGER, BIKE_SHOP, REGROUP or SPLIT one; otherwise the OpenStreetMap pass, saddle or peak at its top, as named there, or a pass on the road within a kilometre ahead of the top and at its elevation; otherwise the town or village the climb ends in (within 300 m of the top, at its elevation), as "Côte de X" under 300 m of gain and "Montée de X" above (© OpenStreetMap contributors, ODbL). Null when none: clients then number the climb ("Climb N"). Never a hamlet, a ski resort or a place below or above the top.
@override final  String? name;
/// Where name comes from: WAYPOINT, a point the route's author put near the top; OSM, the OpenStreetMap pass, saddle, peak, town or village at the top. Null when name is.
@override final  String? nameSource;
/// The bare place name behind name, as OpenStreetMap gives it (article included: "Le Moucherotte"), so that a client words the climb in its own language ("Climb to Le Moucherotte"). Set only when the backend built the French prefix of name ("Côte de X", "Montée du X"); null for a waypoint, a pass or any name used as is, and when name is. name stays as is for older clients.
@override final  String? namePlace;
/// The kind of climb of name: COTE ("Côte de X", under 300 m of gain) or MONTEE ("Montée de X"). Set exactly when namePlace is.
@override final  String? nameKind;

/// Create a copy of ClimbDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ClimbDtoCopyWith<_ClimbDto> get copyWith => __$ClimbDtoCopyWithImpl<_ClimbDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ClimbDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ClimbDto&&(identical(other.startDistance, startDistance) || other.startDistance == startDistance)&&(identical(other.endDistance, endDistance) || other.endDistance == endDistance)&&(identical(other.elevationGain, elevationGain) || other.elevationGain == elevationGain)&&(identical(other.averageGradient, averageGradient) || other.averageGradient == averageGradient)&&(identical(other.maxGradient, maxGradient) || other.maxGradient == maxGradient)&&const DeepCollectionEquality().equals(other.parts, _parts)&&(identical(other.category, category) || other.category == category)&&(identical(other.name, name) || other.name == name)&&(identical(other.nameSource, nameSource) || other.nameSource == nameSource)&&(identical(other.namePlace, namePlace) || other.namePlace == namePlace)&&(identical(other.nameKind, nameKind) || other.nameKind == nameKind));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,startDistance,endDistance,elevationGain,averageGradient,maxGradient,const DeepCollectionEquality().hash(_parts),category,name,nameSource,namePlace,nameKind);
}

@override
String toString() {
    return 'ClimbDto(startDistance: $startDistance, endDistance: $endDistance, elevationGain: $elevationGain, averageGradient: $averageGradient, maxGradient: $maxGradient, parts: $parts, category: $category, name: $name, nameSource: $nameSource, namePlace: $namePlace, nameKind: $nameKind)';
}


}

/// @nodoc
abstract mixin class _$ClimbDtoCopyWith<$Res> implements $ClimbDtoCopyWith<$Res> {
  factory _$ClimbDtoCopyWith(_ClimbDto value, $Res Function(_ClimbDto) _then) = __$ClimbDtoCopyWithImpl;
@override @useResult
$Res call({
 int startDistance, int endDistance, int elevationGain, num averageGradient, num maxGradient, List<ClimbPartDto> parts, String? category, String? name, String? nameSource, String? namePlace, String? nameKind
});




}
/// @nodoc
class __$ClimbDtoCopyWithImpl<$Res>
    implements _$ClimbDtoCopyWith<$Res> {
  __$ClimbDtoCopyWithImpl(this._self, this._then);

  final _ClimbDto _self;
  final $Res Function(_ClimbDto) _then;

/// Create a copy of ClimbDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? startDistance = null,Object? endDistance = null,Object? elevationGain = null,Object? averageGradient = null,Object? maxGradient = null,Object? parts = null,Object? category = freezed,Object? name = freezed,Object? nameSource = freezed,Object? namePlace = freezed,Object? nameKind = freezed,}) {
  return _then(_ClimbDto(
startDistance: null == startDistance ? _self.startDistance : startDistance // ignore: cast_nullable_to_non_nullable
as int,endDistance: null == endDistance ? _self.endDistance : endDistance // ignore: cast_nullable_to_non_nullable
as int,elevationGain: null == elevationGain ? _self.elevationGain : elevationGain // ignore: cast_nullable_to_non_nullable
as int,averageGradient: null == averageGradient ? _self.averageGradient : averageGradient // ignore: cast_nullable_to_non_nullable
as num,maxGradient: null == maxGradient ? _self.maxGradient : maxGradient // ignore: cast_nullable_to_non_nullable
as num,parts: null == parts ? _self._parts : parts // ignore: cast_nullable_to_non_nullable
as List<ClimbPartDto>,category: freezed == category ? _self.category : category // ignore: cast_nullable_to_non_nullable
as String?,name: freezed == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String?,nameSource: freezed == nameSource ? _self.nameSource : nameSource // ignore: cast_nullable_to_non_nullable
as String?,namePlace: freezed == namePlace ? _self.namePlace : namePlace // ignore: cast_nullable_to_non_nullable
as String?,nameKind: freezed == nameKind ? _self.nameKind : nameKind // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
