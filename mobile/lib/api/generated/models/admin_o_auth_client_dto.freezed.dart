// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'admin_o_auth_client_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$AdminOAuthClientDto {

/// Application ID (TSID)
 String get id;/// Public client_id
 String get clientId; String get name; List<String> get redirectUris;/// Domain ID (TSID)
 String get domainId;/// Domain hostname
 String get domainName;/// Owner ID (TSID)
 String get ownerId; String get ownerDisplayName; String get ownerEmail; String get createdAt; String get updatedAt;/// Members holding a live access through it
 int get authorizedMembers;
/// Create a copy of AdminOAuthClientDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$AdminOAuthClientDtoCopyWith<AdminOAuthClientDto> get copyWith => _$AdminOAuthClientDtoCopyWithImpl<AdminOAuthClientDto>(this as AdminOAuthClientDto, _$identity);

  /// Serializes this AdminOAuthClientDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as AdminOAuthClientDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is AdminOAuthClientDto&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.clientId, _this.clientId) || other.clientId == _this.clientId)&&(identical(other.name, _this.name) || other.name == _this.name)&&const DeepCollectionEquality().equals(other.redirectUris, _this.redirectUris)&&(identical(other.domainId, _this.domainId) || other.domainId == _this.domainId)&&(identical(other.domainName, _this.domainName) || other.domainName == _this.domainName)&&(identical(other.ownerId, _this.ownerId) || other.ownerId == _this.ownerId)&&(identical(other.ownerDisplayName, _this.ownerDisplayName) || other.ownerDisplayName == _this.ownerDisplayName)&&(identical(other.ownerEmail, _this.ownerEmail) || other.ownerEmail == _this.ownerEmail)&&(identical(other.createdAt, _this.createdAt) || other.createdAt == _this.createdAt)&&(identical(other.updatedAt, _this.updatedAt) || other.updatedAt == _this.updatedAt)&&(identical(other.authorizedMembers, _this.authorizedMembers) || other.authorizedMembers == _this.authorizedMembers));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as AdminOAuthClientDto;
  return Object.hash(runtimeType,_this.id,_this.clientId,_this.name,const DeepCollectionEquality().hash(_this.redirectUris),_this.domainId,_this.domainName,_this.ownerId,_this.ownerDisplayName,_this.ownerEmail,_this.createdAt,_this.updatedAt,_this.authorizedMembers);
}

@override
String toString() {
  final _this = this as AdminOAuthClientDto;
  return 'AdminOAuthClientDto(id: ${_this.id}, clientId: ${_this.clientId}, name: ${_this.name}, redirectUris: ${_this.redirectUris}, domainId: ${_this.domainId}, domainName: ${_this.domainName}, ownerId: ${_this.ownerId}, ownerDisplayName: ${_this.ownerDisplayName}, ownerEmail: ${_this.ownerEmail}, createdAt: ${_this.createdAt}, updatedAt: ${_this.updatedAt}, authorizedMembers: ${_this.authorizedMembers})';
}


}

/// @nodoc
abstract mixin class $AdminOAuthClientDtoCopyWith<$Res>  {
  factory $AdminOAuthClientDtoCopyWith(AdminOAuthClientDto value, $Res Function(AdminOAuthClientDto) _then) = _$AdminOAuthClientDtoCopyWithImpl;
@useResult
$Res call({
 String id, String clientId, String name, List<String> redirectUris, String domainId, String domainName, String ownerId, String ownerDisplayName, String ownerEmail, String createdAt, String updatedAt, int authorizedMembers
});




}
/// @nodoc
class _$AdminOAuthClientDtoCopyWithImpl<$Res>
    implements $AdminOAuthClientDtoCopyWith<$Res> {
  _$AdminOAuthClientDtoCopyWithImpl(this._self, this._then);

  final AdminOAuthClientDto _self;
  final $Res Function(AdminOAuthClientDto) _then;

/// Create a copy of AdminOAuthClientDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? id = null,Object? clientId = null,Object? name = null,Object? redirectUris = null,Object? domainId = null,Object? domainName = null,Object? ownerId = null,Object? ownerDisplayName = null,Object? ownerEmail = null,Object? createdAt = null,Object? updatedAt = null,Object? authorizedMembers = null,}) {
  return _then(AdminOAuthClientDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,redirectUris: null == redirectUris ? _self.redirectUris : redirectUris // ignore: cast_nullable_to_non_nullable
as List<String>,domainId: null == domainId ? _self.domainId : domainId // ignore: cast_nullable_to_non_nullable
as String,domainName: null == domainName ? _self.domainName : domainName // ignore: cast_nullable_to_non_nullable
as String,ownerId: null == ownerId ? _self.ownerId : ownerId // ignore: cast_nullable_to_non_nullable
as String,ownerDisplayName: null == ownerDisplayName ? _self.ownerDisplayName : ownerDisplayName // ignore: cast_nullable_to_non_nullable
as String,ownerEmail: null == ownerEmail ? _self.ownerEmail : ownerEmail // ignore: cast_nullable_to_non_nullable
as String,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String,updatedAt: null == updatedAt ? _self.updatedAt : updatedAt // ignore: cast_nullable_to_non_nullable
as String,authorizedMembers: null == authorizedMembers ? _self.authorizedMembers : authorizedMembers // ignore: cast_nullable_to_non_nullable
as int,
  ));
}

}


/// Adds pattern-matching-related methods to [AdminOAuthClientDto].
extension AdminOAuthClientDtoPatterns on AdminOAuthClientDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _AdminOAuthClientDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _AdminOAuthClientDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _AdminOAuthClientDto value)  $default,){
final _that = this;
switch (_that) {
case _AdminOAuthClientDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _AdminOAuthClientDto value)?  $default,){
final _that = this;
switch (_that) {
case _AdminOAuthClientDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String id,  String clientId,  String name,  List<String> redirectUris,  String domainId,  String domainName,  String ownerId,  String ownerDisplayName,  String ownerEmail,  String createdAt,  String updatedAt,  int authorizedMembers)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _AdminOAuthClientDto() when $default != null:
return $default(_that.id,_that.clientId,_that.name,_that.redirectUris,_that.domainId,_that.domainName,_that.ownerId,_that.ownerDisplayName,_that.ownerEmail,_that.createdAt,_that.updatedAt,_that.authorizedMembers);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String id,  String clientId,  String name,  List<String> redirectUris,  String domainId,  String domainName,  String ownerId,  String ownerDisplayName,  String ownerEmail,  String createdAt,  String updatedAt,  int authorizedMembers)  $default,) {final _that = this;
switch (_that) {
case _AdminOAuthClientDto():
return $default(_that.id,_that.clientId,_that.name,_that.redirectUris,_that.domainId,_that.domainName,_that.ownerId,_that.ownerDisplayName,_that.ownerEmail,_that.createdAt,_that.updatedAt,_that.authorizedMembers);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String id,  String clientId,  String name,  List<String> redirectUris,  String domainId,  String domainName,  String ownerId,  String ownerDisplayName,  String ownerEmail,  String createdAt,  String updatedAt,  int authorizedMembers)?  $default,) {final _that = this;
switch (_that) {
case _AdminOAuthClientDto() when $default != null:
return $default(_that.id,_that.clientId,_that.name,_that.redirectUris,_that.domainId,_that.domainName,_that.ownerId,_that.ownerDisplayName,_that.ownerEmail,_that.createdAt,_that.updatedAt,_that.authorizedMembers);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _AdminOAuthClientDto implements AdminOAuthClientDto {
  const _AdminOAuthClientDto({required this.id, required this.clientId, required this.name, required  List<String> redirectUris, required this.domainId, required this.domainName, required this.ownerId, required this.ownerDisplayName, required this.ownerEmail, required this.createdAt, required this.updatedAt, required this.authorizedMembers}): _redirectUris = redirectUris;
  factory _AdminOAuthClientDto.fromJson(Map<String, dynamic> json) => _$AdminOAuthClientDtoFromJson(json);

/// Application ID (TSID)
@override final  String id;
/// Public client_id
@override final  String clientId;
@override final  String name;
 final  List<String> _redirectUris;
@override List<String> get redirectUris {
  if (_redirectUris is EqualUnmodifiableListView) return _redirectUris;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_redirectUris);
}

/// Domain ID (TSID)
@override final  String domainId;
/// Domain hostname
@override final  String domainName;
/// Owner ID (TSID)
@override final  String ownerId;
@override final  String ownerDisplayName;
@override final  String ownerEmail;
@override final  String createdAt;
@override final  String updatedAt;
/// Members holding a live access through it
@override final  int authorizedMembers;

/// Create a copy of AdminOAuthClientDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$AdminOAuthClientDtoCopyWith<_AdminOAuthClientDto> get copyWith => __$AdminOAuthClientDtoCopyWithImpl<_AdminOAuthClientDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$AdminOAuthClientDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _AdminOAuthClientDto&&(identical(other.id, id) || other.id == id)&&(identical(other.clientId, clientId) || other.clientId == clientId)&&(identical(other.name, name) || other.name == name)&&const DeepCollectionEquality().equals(other.redirectUris, _redirectUris)&&(identical(other.domainId, domainId) || other.domainId == domainId)&&(identical(other.domainName, domainName) || other.domainName == domainName)&&(identical(other.ownerId, ownerId) || other.ownerId == ownerId)&&(identical(other.ownerDisplayName, ownerDisplayName) || other.ownerDisplayName == ownerDisplayName)&&(identical(other.ownerEmail, ownerEmail) || other.ownerEmail == ownerEmail)&&(identical(other.createdAt, createdAt) || other.createdAt == createdAt)&&(identical(other.updatedAt, updatedAt) || other.updatedAt == updatedAt)&&(identical(other.authorizedMembers, authorizedMembers) || other.authorizedMembers == authorizedMembers));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,id,clientId,name,const DeepCollectionEquality().hash(_redirectUris),domainId,domainName,ownerId,ownerDisplayName,ownerEmail,createdAt,updatedAt,authorizedMembers);
}

@override
String toString() {
    return 'AdminOAuthClientDto(id: $id, clientId: $clientId, name: $name, redirectUris: $redirectUris, domainId: $domainId, domainName: $domainName, ownerId: $ownerId, ownerDisplayName: $ownerDisplayName, ownerEmail: $ownerEmail, createdAt: $createdAt, updatedAt: $updatedAt, authorizedMembers: $authorizedMembers)';
}


}

/// @nodoc
abstract mixin class _$AdminOAuthClientDtoCopyWith<$Res> implements $AdminOAuthClientDtoCopyWith<$Res> {
  factory _$AdminOAuthClientDtoCopyWith(_AdminOAuthClientDto value, $Res Function(_AdminOAuthClientDto) _then) = __$AdminOAuthClientDtoCopyWithImpl;
@override @useResult
$Res call({
 String id, String clientId, String name, List<String> redirectUris, String domainId, String domainName, String ownerId, String ownerDisplayName, String ownerEmail, String createdAt, String updatedAt, int authorizedMembers
});




}
/// @nodoc
class __$AdminOAuthClientDtoCopyWithImpl<$Res>
    implements _$AdminOAuthClientDtoCopyWith<$Res> {
  __$AdminOAuthClientDtoCopyWithImpl(this._self, this._then);

  final _AdminOAuthClientDto _self;
  final $Res Function(_AdminOAuthClientDto) _then;

/// Create a copy of AdminOAuthClientDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? id = null,Object? clientId = null,Object? name = null,Object? redirectUris = null,Object? domainId = null,Object? domainName = null,Object? ownerId = null,Object? ownerDisplayName = null,Object? ownerEmail = null,Object? createdAt = null,Object? updatedAt = null,Object? authorizedMembers = null,}) {
  return _then(_AdminOAuthClientDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,redirectUris: null == redirectUris ? _self._redirectUris : redirectUris // ignore: cast_nullable_to_non_nullable
as List<String>,domainId: null == domainId ? _self.domainId : domainId // ignore: cast_nullable_to_non_nullable
as String,domainName: null == domainName ? _self.domainName : domainName // ignore: cast_nullable_to_non_nullable
as String,ownerId: null == ownerId ? _self.ownerId : ownerId // ignore: cast_nullable_to_non_nullable
as String,ownerDisplayName: null == ownerDisplayName ? _self.ownerDisplayName : ownerDisplayName // ignore: cast_nullable_to_non_nullable
as String,ownerEmail: null == ownerEmail ? _self.ownerEmail : ownerEmail // ignore: cast_nullable_to_non_nullable
as String,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String,updatedAt: null == updatedAt ? _self.updatedAt : updatedAt // ignore: cast_nullable_to_non_nullable
as String,authorizedMembers: null == authorizedMembers ? _self.authorizedMembers : authorizedMembers // ignore: cast_nullable_to_non_nullable
as int,
  ));
}


}

// dart format on
