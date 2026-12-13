// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'o_auth_client_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$OAuthClientDto {

/// Application ID (TSID), for PUT and DELETE
 String get id;/// Public client_id, generated
 String get clientId; String get name;/// As stored: normalized
 List<String> get redirectUris; String get createdAt; String get updatedAt;/// Members holding a live access through it — a count, never who
 int get authorizedMembers;
/// Create a copy of OAuthClientDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$OAuthClientDtoCopyWith<OAuthClientDto> get copyWith => _$OAuthClientDtoCopyWithImpl<OAuthClientDto>(this as OAuthClientDto, _$identity);

  /// Serializes this OAuthClientDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as OAuthClientDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is OAuthClientDto&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.clientId, _this.clientId) || other.clientId == _this.clientId)&&(identical(other.name, _this.name) || other.name == _this.name)&&const DeepCollectionEquality().equals(other.redirectUris, _this.redirectUris)&&(identical(other.createdAt, _this.createdAt) || other.createdAt == _this.createdAt)&&(identical(other.updatedAt, _this.updatedAt) || other.updatedAt == _this.updatedAt)&&(identical(other.authorizedMembers, _this.authorizedMembers) || other.authorizedMembers == _this.authorizedMembers));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as OAuthClientDto;
  return Object.hash(runtimeType,_this.id,_this.clientId,_this.name,const DeepCollectionEquality().hash(_this.redirectUris),_this.createdAt,_this.updatedAt,_this.authorizedMembers);
}

@override
String toString() {
  final _this = this as OAuthClientDto;
  return 'OAuthClientDto(id: ${_this.id}, clientId: ${_this.clientId}, name: ${_this.name}, redirectUris: ${_this.redirectUris}, createdAt: ${_this.createdAt}, updatedAt: ${_this.updatedAt}, authorizedMembers: ${_this.authorizedMembers})';
}


}

/// @nodoc
abstract mixin class $OAuthClientDtoCopyWith<$Res>  {
  factory $OAuthClientDtoCopyWith(OAuthClientDto value, $Res Function(OAuthClientDto) _then) = _$OAuthClientDtoCopyWithImpl;
@useResult
$Res call({
 String id, String clientId, String name, List<String> redirectUris, String createdAt, String updatedAt, int authorizedMembers
});




}
/// @nodoc
class _$OAuthClientDtoCopyWithImpl<$Res>
    implements $OAuthClientDtoCopyWith<$Res> {
  _$OAuthClientDtoCopyWithImpl(this._self, this._then);

  final OAuthClientDto _self;
  final $Res Function(OAuthClientDto) _then;

/// Create a copy of OAuthClientDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? id = null,Object? clientId = null,Object? name = null,Object? redirectUris = null,Object? createdAt = null,Object? updatedAt = null,Object? authorizedMembers = null,}) {
  return _then(OAuthClientDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,redirectUris: null == redirectUris ? _self.redirectUris : redirectUris // ignore: cast_nullable_to_non_nullable
as List<String>,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String,updatedAt: null == updatedAt ? _self.updatedAt : updatedAt // ignore: cast_nullable_to_non_nullable
as String,authorizedMembers: null == authorizedMembers ? _self.authorizedMembers : authorizedMembers // ignore: cast_nullable_to_non_nullable
as int,
  ));
}

}


/// Adds pattern-matching-related methods to [OAuthClientDto].
extension OAuthClientDtoPatterns on OAuthClientDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _OAuthClientDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _OAuthClientDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _OAuthClientDto value)  $default,){
final _that = this;
switch (_that) {
case _OAuthClientDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _OAuthClientDto value)?  $default,){
final _that = this;
switch (_that) {
case _OAuthClientDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String id,  String clientId,  String name,  List<String> redirectUris,  String createdAt,  String updatedAt,  int authorizedMembers)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _OAuthClientDto() when $default != null:
return $default(_that.id,_that.clientId,_that.name,_that.redirectUris,_that.createdAt,_that.updatedAt,_that.authorizedMembers);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String id,  String clientId,  String name,  List<String> redirectUris,  String createdAt,  String updatedAt,  int authorizedMembers)  $default,) {final _that = this;
switch (_that) {
case _OAuthClientDto():
return $default(_that.id,_that.clientId,_that.name,_that.redirectUris,_that.createdAt,_that.updatedAt,_that.authorizedMembers);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String id,  String clientId,  String name,  List<String> redirectUris,  String createdAt,  String updatedAt,  int authorizedMembers)?  $default,) {final _that = this;
switch (_that) {
case _OAuthClientDto() when $default != null:
return $default(_that.id,_that.clientId,_that.name,_that.redirectUris,_that.createdAt,_that.updatedAt,_that.authorizedMembers);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _OAuthClientDto implements OAuthClientDto {
  const _OAuthClientDto({required this.id, required this.clientId, required this.name, required  List<String> redirectUris, required this.createdAt, required this.updatedAt, required this.authorizedMembers}): _redirectUris = redirectUris;
  factory _OAuthClientDto.fromJson(Map<String, dynamic> json) => _$OAuthClientDtoFromJson(json);

/// Application ID (TSID), for PUT and DELETE
@override final  String id;
/// Public client_id, generated
@override final  String clientId;
@override final  String name;
/// As stored: normalized
 final  List<String> _redirectUris;
/// As stored: normalized
@override List<String> get redirectUris {
  if (_redirectUris is EqualUnmodifiableListView) return _redirectUris;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_redirectUris);
}

@override final  String createdAt;
@override final  String updatedAt;
/// Members holding a live access through it — a count, never who
@override final  int authorizedMembers;

/// Create a copy of OAuthClientDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$OAuthClientDtoCopyWith<_OAuthClientDto> get copyWith => __$OAuthClientDtoCopyWithImpl<_OAuthClientDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$OAuthClientDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _OAuthClientDto&&(identical(other.id, id) || other.id == id)&&(identical(other.clientId, clientId) || other.clientId == clientId)&&(identical(other.name, name) || other.name == name)&&const DeepCollectionEquality().equals(other.redirectUris, _redirectUris)&&(identical(other.createdAt, createdAt) || other.createdAt == createdAt)&&(identical(other.updatedAt, updatedAt) || other.updatedAt == updatedAt)&&(identical(other.authorizedMembers, authorizedMembers) || other.authorizedMembers == authorizedMembers));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,id,clientId,name,const DeepCollectionEquality().hash(_redirectUris),createdAt,updatedAt,authorizedMembers);
}

@override
String toString() {
    return 'OAuthClientDto(id: $id, clientId: $clientId, name: $name, redirectUris: $redirectUris, createdAt: $createdAt, updatedAt: $updatedAt, authorizedMembers: $authorizedMembers)';
}


}

/// @nodoc
abstract mixin class _$OAuthClientDtoCopyWith<$Res> implements $OAuthClientDtoCopyWith<$Res> {
  factory _$OAuthClientDtoCopyWith(_OAuthClientDto value, $Res Function(_OAuthClientDto) _then) = __$OAuthClientDtoCopyWithImpl;
@override @useResult
$Res call({
 String id, String clientId, String name, List<String> redirectUris, String createdAt, String updatedAt, int authorizedMembers
});




}
/// @nodoc
class __$OAuthClientDtoCopyWithImpl<$Res>
    implements _$OAuthClientDtoCopyWith<$Res> {
  __$OAuthClientDtoCopyWithImpl(this._self, this._then);

  final _OAuthClientDto _self;
  final $Res Function(_OAuthClientDto) _then;

/// Create a copy of OAuthClientDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? id = null,Object? clientId = null,Object? name = null,Object? redirectUris = null,Object? createdAt = null,Object? updatedAt = null,Object? authorizedMembers = null,}) {
  return _then(_OAuthClientDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,redirectUris: null == redirectUris ? _self._redirectUris : redirectUris // ignore: cast_nullable_to_non_nullable
as List<String>,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String,updatedAt: null == updatedAt ? _self.updatedAt : updatedAt // ignore: cast_nullable_to_non_nullable
as String,authorizedMembers: null == authorizedMembers ? _self.authorizedMembers : authorizedMembers // ignore: cast_nullable_to_non_nullable
as int,
  ));
}


}

// dart format on
