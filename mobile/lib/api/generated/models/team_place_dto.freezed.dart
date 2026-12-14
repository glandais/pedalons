// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'team_place_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$TeamPlaceDto {

/// Place ID (TSID)
 String get id; String get name; bool get startPlace; bool get endPlace; String? get address; String? get link; GeoJsonPoint? get geometry;/// Internal notes, organizers and admins only
 String? get notes;
/// Create a copy of TeamPlaceDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$TeamPlaceDtoCopyWith<TeamPlaceDto> get copyWith => _$TeamPlaceDtoCopyWithImpl<TeamPlaceDto>(this as TeamPlaceDto, _$identity);

  /// Serializes this TeamPlaceDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as TeamPlaceDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is TeamPlaceDto&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.name, _this.name) || other.name == _this.name)&&(identical(other.startPlace, _this.startPlace) || other.startPlace == _this.startPlace)&&(identical(other.endPlace, _this.endPlace) || other.endPlace == _this.endPlace)&&(identical(other.address, _this.address) || other.address == _this.address)&&(identical(other.link, _this.link) || other.link == _this.link)&&(identical(other.geometry, _this.geometry) || other.geometry == _this.geometry)&&(identical(other.notes, _this.notes) || other.notes == _this.notes));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as TeamPlaceDto;
  return Object.hash(runtimeType,_this.id,_this.name,_this.startPlace,_this.endPlace,_this.address,_this.link,_this.geometry,_this.notes);
}

@override
String toString() {
  final _this = this as TeamPlaceDto;
  return 'TeamPlaceDto(id: ${_this.id}, name: ${_this.name}, startPlace: ${_this.startPlace}, endPlace: ${_this.endPlace}, address: ${_this.address}, link: ${_this.link}, geometry: ${_this.geometry}, notes: ${_this.notes})';
}


}

/// @nodoc
abstract mixin class $TeamPlaceDtoCopyWith<$Res>  {
  factory $TeamPlaceDtoCopyWith(TeamPlaceDto value, $Res Function(TeamPlaceDto) _then) = _$TeamPlaceDtoCopyWithImpl;
@useResult
$Res call({
 String id, String name, bool startPlace, bool endPlace, String? address, String? link, GeoJsonPoint? geometry, String? notes
});


$GeoJsonPointCopyWith<$Res>? get geometry;

}
/// @nodoc
class _$TeamPlaceDtoCopyWithImpl<$Res>
    implements $TeamPlaceDtoCopyWith<$Res> {
  _$TeamPlaceDtoCopyWithImpl(this._self, this._then);

  final TeamPlaceDto _self;
  final $Res Function(TeamPlaceDto) _then;

/// Create a copy of TeamPlaceDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? id = null,Object? name = null,Object? startPlace = null,Object? endPlace = null,Object? address = freezed,Object? link = freezed,Object? geometry = freezed,Object? notes = freezed,}) {
  return _then(TeamPlaceDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,startPlace: null == startPlace ? _self.startPlace : startPlace // ignore: cast_nullable_to_non_nullable
as bool,endPlace: null == endPlace ? _self.endPlace : endPlace // ignore: cast_nullable_to_non_nullable
as bool,address: freezed == address ? _self.address : address // ignore: cast_nullable_to_non_nullable
as String?,link: freezed == link ? _self.link : link // ignore: cast_nullable_to_non_nullable
as String?,geometry: freezed == geometry ? _self.geometry : geometry // ignore: cast_nullable_to_non_nullable
as GeoJsonPoint?,notes: freezed == notes ? _self.notes : notes // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}
/// Create a copy of TeamPlaceDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$GeoJsonPointCopyWith<$Res>? get geometry {
    if (_self.geometry == null) {
    return null;
  }

  return $GeoJsonPointCopyWith<$Res>(_self.geometry!, (value) {
    return _then(_self.copyWith(geometry: value));
  });
}
}


/// Adds pattern-matching-related methods to [TeamPlaceDto].
extension TeamPlaceDtoPatterns on TeamPlaceDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _TeamPlaceDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _TeamPlaceDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _TeamPlaceDto value)  $default,){
final _that = this;
switch (_that) {
case _TeamPlaceDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _TeamPlaceDto value)?  $default,){
final _that = this;
switch (_that) {
case _TeamPlaceDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String id,  String name,  bool startPlace,  bool endPlace,  String? address,  String? link,  GeoJsonPoint? geometry,  String? notes)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _TeamPlaceDto() when $default != null:
return $default(_that.id,_that.name,_that.startPlace,_that.endPlace,_that.address,_that.link,_that.geometry,_that.notes);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String id,  String name,  bool startPlace,  bool endPlace,  String? address,  String? link,  GeoJsonPoint? geometry,  String? notes)  $default,) {final _that = this;
switch (_that) {
case _TeamPlaceDto():
return $default(_that.id,_that.name,_that.startPlace,_that.endPlace,_that.address,_that.link,_that.geometry,_that.notes);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String id,  String name,  bool startPlace,  bool endPlace,  String? address,  String? link,  GeoJsonPoint? geometry,  String? notes)?  $default,) {final _that = this;
switch (_that) {
case _TeamPlaceDto() when $default != null:
return $default(_that.id,_that.name,_that.startPlace,_that.endPlace,_that.address,_that.link,_that.geometry,_that.notes);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _TeamPlaceDto implements TeamPlaceDto {
  const _TeamPlaceDto({required this.id, required this.name, required this.startPlace, required this.endPlace, this.address, this.link, this.geometry, this.notes});
  factory _TeamPlaceDto.fromJson(Map<String, dynamic> json) => _$TeamPlaceDtoFromJson(json);

/// Place ID (TSID)
@override final  String id;
@override final  String name;
@override final  bool startPlace;
@override final  bool endPlace;
@override final  String? address;
@override final  String? link;
@override final  GeoJsonPoint? geometry;
/// Internal notes, organizers and admins only
@override final  String? notes;

/// Create a copy of TeamPlaceDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$TeamPlaceDtoCopyWith<_TeamPlaceDto> get copyWith => __$TeamPlaceDtoCopyWithImpl<_TeamPlaceDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$TeamPlaceDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _TeamPlaceDto&&(identical(other.id, id) || other.id == id)&&(identical(other.name, name) || other.name == name)&&(identical(other.startPlace, startPlace) || other.startPlace == startPlace)&&(identical(other.endPlace, endPlace) || other.endPlace == endPlace)&&(identical(other.address, address) || other.address == address)&&(identical(other.link, link) || other.link == link)&&(identical(other.geometry, geometry) || other.geometry == geometry)&&(identical(other.notes, notes) || other.notes == notes));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,id,name,startPlace,endPlace,address,link,geometry,notes);
}

@override
String toString() {
    return 'TeamPlaceDto(id: $id, name: $name, startPlace: $startPlace, endPlace: $endPlace, address: $address, link: $link, geometry: $geometry, notes: $notes)';
}


}

/// @nodoc
abstract mixin class _$TeamPlaceDtoCopyWith<$Res> implements $TeamPlaceDtoCopyWith<$Res> {
  factory _$TeamPlaceDtoCopyWith(_TeamPlaceDto value, $Res Function(_TeamPlaceDto) _then) = __$TeamPlaceDtoCopyWithImpl;
@override @useResult
$Res call({
 String id, String name, bool startPlace, bool endPlace, String? address, String? link, GeoJsonPoint? geometry, String? notes
});


@override $GeoJsonPointCopyWith<$Res>? get geometry;

}
/// @nodoc
class __$TeamPlaceDtoCopyWithImpl<$Res>
    implements _$TeamPlaceDtoCopyWith<$Res> {
  __$TeamPlaceDtoCopyWithImpl(this._self, this._then);

  final _TeamPlaceDto _self;
  final $Res Function(_TeamPlaceDto) _then;

/// Create a copy of TeamPlaceDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? id = null,Object? name = null,Object? startPlace = null,Object? endPlace = null,Object? address = freezed,Object? link = freezed,Object? geometry = freezed,Object? notes = freezed,}) {
  return _then(_TeamPlaceDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,startPlace: null == startPlace ? _self.startPlace : startPlace // ignore: cast_nullable_to_non_nullable
as bool,endPlace: null == endPlace ? _self.endPlace : endPlace // ignore: cast_nullable_to_non_nullable
as bool,address: freezed == address ? _self.address : address // ignore: cast_nullable_to_non_nullable
as String?,link: freezed == link ? _self.link : link // ignore: cast_nullable_to_non_nullable
as String?,geometry: freezed == geometry ? _self.geometry : geometry // ignore: cast_nullable_to_non_nullable
as GeoJsonPoint?,notes: freezed == notes ? _self.notes : notes // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

/// Create a copy of TeamPlaceDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$GeoJsonPointCopyWith<$Res>? get geometry {
    if (_self.geometry == null) {
    return null;
  }

  return $GeoJsonPointCopyWith<$Res>(_self.geometry!, (value) {
    return _then(_self.copyWith(geometry: value));
  });
}
}

// dart format on
