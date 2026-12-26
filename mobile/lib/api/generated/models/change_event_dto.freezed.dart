// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'change_event_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ChangeEventDto {

/// Kind of object that changed
 ChangeEventDtoTypeType get type;/// API identifier of the object: the TSID for a route, ride or trip, the public UUID for a GPX preview
 String get id;/// What happened: CREATED, EDITED, STATUS, TRACK, ELEVATION_HD, DELETED, RESTORED, WEATHER, THUMBNAIL, STORY (a text written after a ride, since 23.5.0). Unknown values must be ignored.
 List<String> get natures;/// Slug of the owning team; null for a GPX preview (no team)
 String? get team;/// Slug of the object; null for a GPX preview (see id)
 String? get slug;/// The object's slug before this change, when the change gave it a new one (always with EDITED): a page open under the old address reads it again there, the server resolving the old slug
 String? get previousSlug;
/// Create a copy of ChangeEventDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ChangeEventDtoCopyWith<ChangeEventDto> get copyWith => _$ChangeEventDtoCopyWithImpl<ChangeEventDto>(this as ChangeEventDto, _$identity);

  /// Serializes this ChangeEventDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ChangeEventDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ChangeEventDto&&(identical(other.type, _this.type) || other.type == _this.type)&&(identical(other.id, _this.id) || other.id == _this.id)&&const DeepCollectionEquality().equals(other.natures, _this.natures)&&(identical(other.team, _this.team) || other.team == _this.team)&&(identical(other.slug, _this.slug) || other.slug == _this.slug)&&(identical(other.previousSlug, _this.previousSlug) || other.previousSlug == _this.previousSlug));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ChangeEventDto;
  return Object.hash(runtimeType,_this.type,_this.id,const DeepCollectionEquality().hash(_this.natures),_this.team,_this.slug,_this.previousSlug);
}

@override
String toString() {
  final _this = this as ChangeEventDto;
  return 'ChangeEventDto(type: ${_this.type}, id: ${_this.id}, natures: ${_this.natures}, team: ${_this.team}, slug: ${_this.slug}, previousSlug: ${_this.previousSlug})';
}


}

/// @nodoc
abstract mixin class $ChangeEventDtoCopyWith<$Res>  {
  factory $ChangeEventDtoCopyWith(ChangeEventDto value, $Res Function(ChangeEventDto) _then) = _$ChangeEventDtoCopyWithImpl;
@useResult
$Res call({
 ChangeEventDtoTypeType type, String id, List<String> natures, String? team, String? slug, String? previousSlug
});




}
/// @nodoc
class _$ChangeEventDtoCopyWithImpl<$Res>
    implements $ChangeEventDtoCopyWith<$Res> {
  _$ChangeEventDtoCopyWithImpl(this._self, this._then);

  final ChangeEventDto _self;
  final $Res Function(ChangeEventDto) _then;

/// Create a copy of ChangeEventDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? type = null,Object? id = null,Object? natures = null,Object? team = freezed,Object? slug = freezed,Object? previousSlug = freezed,}) {
  return _then(ChangeEventDto(
type: null == type ? _self.type : type // ignore: cast_nullable_to_non_nullable
as ChangeEventDtoTypeType,id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,natures: null == natures ? _self.natures : natures // ignore: cast_nullable_to_non_nullable
as List<String>,team: freezed == team ? _self.team : team // ignore: cast_nullable_to_non_nullable
as String?,slug: freezed == slug ? _self.slug : slug // ignore: cast_nullable_to_non_nullable
as String?,previousSlug: freezed == previousSlug ? _self.previousSlug : previousSlug // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [ChangeEventDto].
extension ChangeEventDtoPatterns on ChangeEventDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ChangeEventDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ChangeEventDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ChangeEventDto value)  $default,){
final _that = this;
switch (_that) {
case _ChangeEventDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ChangeEventDto value)?  $default,){
final _that = this;
switch (_that) {
case _ChangeEventDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( ChangeEventDtoTypeType type,  String id,  List<String> natures,  String? team,  String? slug,  String? previousSlug)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ChangeEventDto() when $default != null:
return $default(_that.type,_that.id,_that.natures,_that.team,_that.slug,_that.previousSlug);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( ChangeEventDtoTypeType type,  String id,  List<String> natures,  String? team,  String? slug,  String? previousSlug)  $default,) {final _that = this;
switch (_that) {
case _ChangeEventDto():
return $default(_that.type,_that.id,_that.natures,_that.team,_that.slug,_that.previousSlug);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( ChangeEventDtoTypeType type,  String id,  List<String> natures,  String? team,  String? slug,  String? previousSlug)?  $default,) {final _that = this;
switch (_that) {
case _ChangeEventDto() when $default != null:
return $default(_that.type,_that.id,_that.natures,_that.team,_that.slug,_that.previousSlug);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ChangeEventDto implements ChangeEventDto {
  const _ChangeEventDto({required this.type, required this.id, required  List<String> natures, this.team, this.slug, this.previousSlug}): _natures = natures;
  factory _ChangeEventDto.fromJson(Map<String, dynamic> json) => _$ChangeEventDtoFromJson(json);

/// Kind of object that changed
@override final  ChangeEventDtoTypeType type;
/// API identifier of the object: the TSID for a route, ride or trip, the public UUID for a GPX preview
@override final  String id;
/// What happened: CREATED, EDITED, STATUS, TRACK, ELEVATION_HD, DELETED, RESTORED, WEATHER, THUMBNAIL, STORY (a text written after a ride, since 23.5.0). Unknown values must be ignored.
 final  List<String> _natures;
/// What happened: CREATED, EDITED, STATUS, TRACK, ELEVATION_HD, DELETED, RESTORED, WEATHER, THUMBNAIL, STORY (a text written after a ride, since 23.5.0). Unknown values must be ignored.
@override List<String> get natures {
  if (_natures is EqualUnmodifiableListView) return _natures;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_natures);
}

/// Slug of the owning team; null for a GPX preview (no team)
@override final  String? team;
/// Slug of the object; null for a GPX preview (see id)
@override final  String? slug;
/// The object's slug before this change, when the change gave it a new one (always with EDITED): a page open under the old address reads it again there, the server resolving the old slug
@override final  String? previousSlug;

/// Create a copy of ChangeEventDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ChangeEventDtoCopyWith<_ChangeEventDto> get copyWith => __$ChangeEventDtoCopyWithImpl<_ChangeEventDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ChangeEventDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ChangeEventDto&&(identical(other.type, type) || other.type == type)&&(identical(other.id, id) || other.id == id)&&const DeepCollectionEquality().equals(other.natures, _natures)&&(identical(other.team, team) || other.team == team)&&(identical(other.slug, slug) || other.slug == slug)&&(identical(other.previousSlug, previousSlug) || other.previousSlug == previousSlug));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,type,id,const DeepCollectionEquality().hash(_natures),team,slug,previousSlug);
}

@override
String toString() {
    return 'ChangeEventDto(type: $type, id: $id, natures: $natures, team: $team, slug: $slug, previousSlug: $previousSlug)';
}


}

/// @nodoc
abstract mixin class _$ChangeEventDtoCopyWith<$Res> implements $ChangeEventDtoCopyWith<$Res> {
  factory _$ChangeEventDtoCopyWith(_ChangeEventDto value, $Res Function(_ChangeEventDto) _then) = __$ChangeEventDtoCopyWithImpl;
@override @useResult
$Res call({
 ChangeEventDtoTypeType type, String id, List<String> natures, String? team, String? slug, String? previousSlug
});




}
/// @nodoc
class __$ChangeEventDtoCopyWithImpl<$Res>
    implements _$ChangeEventDtoCopyWith<$Res> {
  __$ChangeEventDtoCopyWithImpl(this._self, this._then);

  final _ChangeEventDto _self;
  final $Res Function(_ChangeEventDto) _then;

/// Create a copy of ChangeEventDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? type = null,Object? id = null,Object? natures = null,Object? team = freezed,Object? slug = freezed,Object? previousSlug = freezed,}) {
  return _then(_ChangeEventDto(
type: null == type ? _self.type : type // ignore: cast_nullable_to_non_nullable
as ChangeEventDtoTypeType,id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,natures: null == natures ? _self._natures : natures // ignore: cast_nullable_to_non_nullable
as List<String>,team: freezed == team ? _self.team : team // ignore: cast_nullable_to_non_nullable
as String?,slug: freezed == slug ? _self.slug : slug // ignore: cast_nullable_to_non_nullable
as String?,previousSlug: freezed == previousSlug ? _self.previousSlug : previousSlug // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
