// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'route_in_use_usage_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RouteInUseUsageDto {

/// RIDE or TRIP; a stage is reported under its trip
 String get type;/// Ride or trip URL slug, in the route's team
 String get slug;/// Ride or trip name
 String get name;/// The ride, trip or stage is in the trash
 bool get deleted;/// Date and time of the ride or trip
 String get dateTime;/// Name of the stage when the reference is a trip stage
 String? get stageName;
/// Create a copy of RouteInUseUsageDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RouteInUseUsageDtoCopyWith<RouteInUseUsageDto> get copyWith => _$RouteInUseUsageDtoCopyWithImpl<RouteInUseUsageDto>(this as RouteInUseUsageDto, _$identity);

  /// Serializes this RouteInUseUsageDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RouteInUseUsageDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RouteInUseUsageDto&&(identical(other.type, _this.type) || other.type == _this.type)&&(identical(other.slug, _this.slug) || other.slug == _this.slug)&&(identical(other.name, _this.name) || other.name == _this.name)&&(identical(other.deleted, _this.deleted) || other.deleted == _this.deleted)&&(identical(other.dateTime, _this.dateTime) || other.dateTime == _this.dateTime)&&(identical(other.stageName, _this.stageName) || other.stageName == _this.stageName));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RouteInUseUsageDto;
  return Object.hash(runtimeType,_this.type,_this.slug,_this.name,_this.deleted,_this.dateTime,_this.stageName);
}

@override
String toString() {
  final _this = this as RouteInUseUsageDto;
  return 'RouteInUseUsageDto(type: ${_this.type}, slug: ${_this.slug}, name: ${_this.name}, deleted: ${_this.deleted}, dateTime: ${_this.dateTime}, stageName: ${_this.stageName})';
}


}

/// @nodoc
abstract mixin class $RouteInUseUsageDtoCopyWith<$Res>  {
  factory $RouteInUseUsageDtoCopyWith(RouteInUseUsageDto value, $Res Function(RouteInUseUsageDto) _then) = _$RouteInUseUsageDtoCopyWithImpl;
@useResult
$Res call({
 String type, String slug, String name, bool deleted, String dateTime, String? stageName
});




}
/// @nodoc
class _$RouteInUseUsageDtoCopyWithImpl<$Res>
    implements $RouteInUseUsageDtoCopyWith<$Res> {
  _$RouteInUseUsageDtoCopyWithImpl(this._self, this._then);

  final RouteInUseUsageDto _self;
  final $Res Function(RouteInUseUsageDto) _then;

/// Create a copy of RouteInUseUsageDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? type = null,Object? slug = null,Object? name = null,Object? deleted = null,Object? dateTime = null,Object? stageName = freezed,}) {
  return _then(RouteInUseUsageDto(
type: null == type ? _self.type : type // ignore: cast_nullable_to_non_nullable
as String,slug: null == slug ? _self.slug : slug // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,deleted: null == deleted ? _self.deleted : deleted // ignore: cast_nullable_to_non_nullable
as bool,dateTime: null == dateTime ? _self.dateTime : dateTime // ignore: cast_nullable_to_non_nullable
as String,stageName: freezed == stageName ? _self.stageName : stageName // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [RouteInUseUsageDto].
extension RouteInUseUsageDtoPatterns on RouteInUseUsageDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RouteInUseUsageDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RouteInUseUsageDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RouteInUseUsageDto value)  $default,){
final _that = this;
switch (_that) {
case _RouteInUseUsageDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RouteInUseUsageDto value)?  $default,){
final _that = this;
switch (_that) {
case _RouteInUseUsageDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String type,  String slug,  String name,  bool deleted,  String dateTime,  String? stageName)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RouteInUseUsageDto() when $default != null:
return $default(_that.type,_that.slug,_that.name,_that.deleted,_that.dateTime,_that.stageName);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String type,  String slug,  String name,  bool deleted,  String dateTime,  String? stageName)  $default,) {final _that = this;
switch (_that) {
case _RouteInUseUsageDto():
return $default(_that.type,_that.slug,_that.name,_that.deleted,_that.dateTime,_that.stageName);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String type,  String slug,  String name,  bool deleted,  String dateTime,  String? stageName)?  $default,) {final _that = this;
switch (_that) {
case _RouteInUseUsageDto() when $default != null:
return $default(_that.type,_that.slug,_that.name,_that.deleted,_that.dateTime,_that.stageName);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RouteInUseUsageDto implements RouteInUseUsageDto {
  const _RouteInUseUsageDto({required this.type, required this.slug, required this.name, required this.deleted, required this.dateTime, this.stageName});
  factory _RouteInUseUsageDto.fromJson(Map<String, dynamic> json) => _$RouteInUseUsageDtoFromJson(json);

/// RIDE or TRIP; a stage is reported under its trip
@override final  String type;
/// Ride or trip URL slug, in the route's team
@override final  String slug;
/// Ride or trip name
@override final  String name;
/// The ride, trip or stage is in the trash
@override final  bool deleted;
/// Date and time of the ride or trip
@override final  String dateTime;
/// Name of the stage when the reference is a trip stage
@override final  String? stageName;

/// Create a copy of RouteInUseUsageDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RouteInUseUsageDtoCopyWith<_RouteInUseUsageDto> get copyWith => __$RouteInUseUsageDtoCopyWithImpl<_RouteInUseUsageDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RouteInUseUsageDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RouteInUseUsageDto&&(identical(other.type, type) || other.type == type)&&(identical(other.slug, slug) || other.slug == slug)&&(identical(other.name, name) || other.name == name)&&(identical(other.deleted, deleted) || other.deleted == deleted)&&(identical(other.dateTime, dateTime) || other.dateTime == dateTime)&&(identical(other.stageName, stageName) || other.stageName == stageName));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,type,slug,name,deleted,dateTime,stageName);
}

@override
String toString() {
    return 'RouteInUseUsageDto(type: $type, slug: $slug, name: $name, deleted: $deleted, dateTime: $dateTime, stageName: $stageName)';
}


}

/// @nodoc
abstract mixin class _$RouteInUseUsageDtoCopyWith<$Res> implements $RouteInUseUsageDtoCopyWith<$Res> {
  factory _$RouteInUseUsageDtoCopyWith(_RouteInUseUsageDto value, $Res Function(_RouteInUseUsageDto) _then) = __$RouteInUseUsageDtoCopyWithImpl;
@override @useResult
$Res call({
 String type, String slug, String name, bool deleted, String dateTime, String? stageName
});




}
/// @nodoc
class __$RouteInUseUsageDtoCopyWithImpl<$Res>
    implements _$RouteInUseUsageDtoCopyWith<$Res> {
  __$RouteInUseUsageDtoCopyWithImpl(this._self, this._then);

  final _RouteInUseUsageDto _self;
  final $Res Function(_RouteInUseUsageDto) _then;

/// Create a copy of RouteInUseUsageDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? type = null,Object? slug = null,Object? name = null,Object? deleted = null,Object? dateTime = null,Object? stageName = freezed,}) {
  return _then(_RouteInUseUsageDto(
type: null == type ? _self.type : type // ignore: cast_nullable_to_non_nullable
as String,slug: null == slug ? _self.slug : slug // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,deleted: null == deleted ? _self.deleted : deleted // ignore: cast_nullable_to_non_nullable
as bool,dateTime: null == dateTime ? _self.dateTime : dateTime // ignore: cast_nullable_to_non_nullable
as String,stageName: freezed == stageName ? _self.stageName : stageName // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
