// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'admin_unregistered_o_auth_client_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$AdminUnregisteredOAuthClientDto {

/// Public client_id
 String get clientId; String get name; OAuthClientKind get clientKind;/// Domain ID (TSID)
 String get domainId;/// Domain hostname
 String get domainName;/// Members holding a live access through it
 int get authorizedMembers; String get lastUsedAt;
/// Create a copy of AdminUnregisteredOAuthClientDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$AdminUnregisteredOAuthClientDtoCopyWith<AdminUnregisteredOAuthClientDto> get copyWith => _$AdminUnregisteredOAuthClientDtoCopyWithImpl<AdminUnregisteredOAuthClientDto>(this as AdminUnregisteredOAuthClientDto, _$identity);

  /// Serializes this AdminUnregisteredOAuthClientDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as AdminUnregisteredOAuthClientDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is AdminUnregisteredOAuthClientDto&&(identical(other.clientId, _this.clientId) || other.clientId == _this.clientId)&&(identical(other.name, _this.name) || other.name == _this.name)&&(identical(other.clientKind, _this.clientKind) || other.clientKind == _this.clientKind)&&(identical(other.domainId, _this.domainId) || other.domainId == _this.domainId)&&(identical(other.domainName, _this.domainName) || other.domainName == _this.domainName)&&(identical(other.authorizedMembers, _this.authorizedMembers) || other.authorizedMembers == _this.authorizedMembers)&&(identical(other.lastUsedAt, _this.lastUsedAt) || other.lastUsedAt == _this.lastUsedAt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as AdminUnregisteredOAuthClientDto;
  return Object.hash(runtimeType,_this.clientId,_this.name,_this.clientKind,_this.domainId,_this.domainName,_this.authorizedMembers,_this.lastUsedAt);
}

@override
String toString() {
  final _this = this as AdminUnregisteredOAuthClientDto;
  return 'AdminUnregisteredOAuthClientDto(clientId: ${_this.clientId}, name: ${_this.name}, clientKind: ${_this.clientKind}, domainId: ${_this.domainId}, domainName: ${_this.domainName}, authorizedMembers: ${_this.authorizedMembers}, lastUsedAt: ${_this.lastUsedAt})';
}


}

/// @nodoc
abstract mixin class $AdminUnregisteredOAuthClientDtoCopyWith<$Res>  {
  factory $AdminUnregisteredOAuthClientDtoCopyWith(AdminUnregisteredOAuthClientDto value, $Res Function(AdminUnregisteredOAuthClientDto) _then) = _$AdminUnregisteredOAuthClientDtoCopyWithImpl;
@useResult
$Res call({
 String clientId, String name, OAuthClientKind clientKind, String domainId, String domainName, int authorizedMembers, String lastUsedAt
});




}
/// @nodoc
class _$AdminUnregisteredOAuthClientDtoCopyWithImpl<$Res>
    implements $AdminUnregisteredOAuthClientDtoCopyWith<$Res> {
  _$AdminUnregisteredOAuthClientDtoCopyWithImpl(this._self, this._then);

  final AdminUnregisteredOAuthClientDto _self;
  final $Res Function(AdminUnregisteredOAuthClientDto) _then;

/// Create a copy of AdminUnregisteredOAuthClientDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? clientId = null,Object? name = null,Object? clientKind = null,Object? domainId = null,Object? domainName = null,Object? authorizedMembers = null,Object? lastUsedAt = null,}) {
  return _then(AdminUnregisteredOAuthClientDto(
clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,clientKind: null == clientKind ? _self.clientKind : clientKind // ignore: cast_nullable_to_non_nullable
as OAuthClientKind,domainId: null == domainId ? _self.domainId : domainId // ignore: cast_nullable_to_non_nullable
as String,domainName: null == domainName ? _self.domainName : domainName // ignore: cast_nullable_to_non_nullable
as String,authorizedMembers: null == authorizedMembers ? _self.authorizedMembers : authorizedMembers // ignore: cast_nullable_to_non_nullable
as int,lastUsedAt: null == lastUsedAt ? _self.lastUsedAt : lastUsedAt // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [AdminUnregisteredOAuthClientDto].
extension AdminUnregisteredOAuthClientDtoPatterns on AdminUnregisteredOAuthClientDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _AdminUnregisteredOAuthClientDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _AdminUnregisteredOAuthClientDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _AdminUnregisteredOAuthClientDto value)  $default,){
final _that = this;
switch (_that) {
case _AdminUnregisteredOAuthClientDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _AdminUnregisteredOAuthClientDto value)?  $default,){
final _that = this;
switch (_that) {
case _AdminUnregisteredOAuthClientDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String clientId,  String name,  OAuthClientKind clientKind,  String domainId,  String domainName,  int authorizedMembers,  String lastUsedAt)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _AdminUnregisteredOAuthClientDto() when $default != null:
return $default(_that.clientId,_that.name,_that.clientKind,_that.domainId,_that.domainName,_that.authorizedMembers,_that.lastUsedAt);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String clientId,  String name,  OAuthClientKind clientKind,  String domainId,  String domainName,  int authorizedMembers,  String lastUsedAt)  $default,) {final _that = this;
switch (_that) {
case _AdminUnregisteredOAuthClientDto():
return $default(_that.clientId,_that.name,_that.clientKind,_that.domainId,_that.domainName,_that.authorizedMembers,_that.lastUsedAt);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String clientId,  String name,  OAuthClientKind clientKind,  String domainId,  String domainName,  int authorizedMembers,  String lastUsedAt)?  $default,) {final _that = this;
switch (_that) {
case _AdminUnregisteredOAuthClientDto() when $default != null:
return $default(_that.clientId,_that.name,_that.clientKind,_that.domainId,_that.domainName,_that.authorizedMembers,_that.lastUsedAt);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _AdminUnregisteredOAuthClientDto implements AdminUnregisteredOAuthClientDto {
  const _AdminUnregisteredOAuthClientDto({required this.clientId, required this.name, required this.clientKind, required this.domainId, required this.domainName, required this.authorizedMembers, required this.lastUsedAt});
  factory _AdminUnregisteredOAuthClientDto.fromJson(Map<String, dynamic> json) => _$AdminUnregisteredOAuthClientDtoFromJson(json);

/// Public client_id
@override final  String clientId;
@override final  String name;
@override final  OAuthClientKind clientKind;
/// Domain ID (TSID)
@override final  String domainId;
/// Domain hostname
@override final  String domainName;
/// Members holding a live access through it
@override final  int authorizedMembers;
@override final  String lastUsedAt;

/// Create a copy of AdminUnregisteredOAuthClientDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$AdminUnregisteredOAuthClientDtoCopyWith<_AdminUnregisteredOAuthClientDto> get copyWith => __$AdminUnregisteredOAuthClientDtoCopyWithImpl<_AdminUnregisteredOAuthClientDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$AdminUnregisteredOAuthClientDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _AdminUnregisteredOAuthClientDto&&(identical(other.clientId, clientId) || other.clientId == clientId)&&(identical(other.name, name) || other.name == name)&&(identical(other.clientKind, clientKind) || other.clientKind == clientKind)&&(identical(other.domainId, domainId) || other.domainId == domainId)&&(identical(other.domainName, domainName) || other.domainName == domainName)&&(identical(other.authorizedMembers, authorizedMembers) || other.authorizedMembers == authorizedMembers)&&(identical(other.lastUsedAt, lastUsedAt) || other.lastUsedAt == lastUsedAt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,clientId,name,clientKind,domainId,domainName,authorizedMembers,lastUsedAt);
}

@override
String toString() {
    return 'AdminUnregisteredOAuthClientDto(clientId: $clientId, name: $name, clientKind: $clientKind, domainId: $domainId, domainName: $domainName, authorizedMembers: $authorizedMembers, lastUsedAt: $lastUsedAt)';
}


}

/// @nodoc
abstract mixin class _$AdminUnregisteredOAuthClientDtoCopyWith<$Res> implements $AdminUnregisteredOAuthClientDtoCopyWith<$Res> {
  factory _$AdminUnregisteredOAuthClientDtoCopyWith(_AdminUnregisteredOAuthClientDto value, $Res Function(_AdminUnregisteredOAuthClientDto) _then) = __$AdminUnregisteredOAuthClientDtoCopyWithImpl;
@override @useResult
$Res call({
 String clientId, String name, OAuthClientKind clientKind, String domainId, String domainName, int authorizedMembers, String lastUsedAt
});




}
/// @nodoc
class __$AdminUnregisteredOAuthClientDtoCopyWithImpl<$Res>
    implements _$AdminUnregisteredOAuthClientDtoCopyWith<$Res> {
  __$AdminUnregisteredOAuthClientDtoCopyWithImpl(this._self, this._then);

  final _AdminUnregisteredOAuthClientDto _self;
  final $Res Function(_AdminUnregisteredOAuthClientDto) _then;

/// Create a copy of AdminUnregisteredOAuthClientDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? clientId = null,Object? name = null,Object? clientKind = null,Object? domainId = null,Object? domainName = null,Object? authorizedMembers = null,Object? lastUsedAt = null,}) {
  return _then(_AdminUnregisteredOAuthClientDto(
clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,clientKind: null == clientKind ? _self.clientKind : clientKind // ignore: cast_nullable_to_non_nullable
as OAuthClientKind,domainId: null == domainId ? _self.domainId : domainId // ignore: cast_nullable_to_non_nullable
as String,domainName: null == domainName ? _self.domainName : domainName // ignore: cast_nullable_to_non_nullable
as String,authorizedMembers: null == authorizedMembers ? _self.authorizedMembers : authorizedMembers // ignore: cast_nullable_to_non_nullable
as int,lastUsedAt: null == lastUsedAt ? _self.lastUsedAt : lastUsedAt // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
