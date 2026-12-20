// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'authorized_application_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$AuthorizedApplicationDto {

/// Public client_id of the application
 String get clientId;/// The name its owner registered, not verified by the platform; the client_id for an application deleted and not swept yet
 String get applicationName;/// What the user accepted, in the canonical order; without a remembered consent, the union of what its live accesses hold
 List<OAuthScope> get scopes;/// Whether a consent is remembered: false for an access opened before the scopes existed or by an app 1.0.0 to 1.3.5, which will ask again
 bool get remembered;/// The first consent, else the oldest live access of the application
 String get authorizedAt;/// Live accesses of this application for this user
 int get activeSessions;/// REGISTERED: declared by a member, not vetted; BUILTIN: the platform's own local MCP package; METADATA_DOCUMENT: described by the document its client_id points to, not vetted
 String get clientKind;/// The most recent use of the consent or of a live access
 String? get lastUsedAt;/// METADATA_DOCUMENT only: the host serving the document describing the application
 String? get clientHost;
/// Create a copy of AuthorizedApplicationDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$AuthorizedApplicationDtoCopyWith<AuthorizedApplicationDto> get copyWith => _$AuthorizedApplicationDtoCopyWithImpl<AuthorizedApplicationDto>(this as AuthorizedApplicationDto, _$identity);

  /// Serializes this AuthorizedApplicationDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as AuthorizedApplicationDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is AuthorizedApplicationDto&&(identical(other.clientId, _this.clientId) || other.clientId == _this.clientId)&&(identical(other.applicationName, _this.applicationName) || other.applicationName == _this.applicationName)&&const DeepCollectionEquality().equals(other.scopes, _this.scopes)&&(identical(other.remembered, _this.remembered) || other.remembered == _this.remembered)&&(identical(other.authorizedAt, _this.authorizedAt) || other.authorizedAt == _this.authorizedAt)&&(identical(other.activeSessions, _this.activeSessions) || other.activeSessions == _this.activeSessions)&&(identical(other.clientKind, _this.clientKind) || other.clientKind == _this.clientKind)&&(identical(other.lastUsedAt, _this.lastUsedAt) || other.lastUsedAt == _this.lastUsedAt)&&(identical(other.clientHost, _this.clientHost) || other.clientHost == _this.clientHost));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as AuthorizedApplicationDto;
  return Object.hash(runtimeType,_this.clientId,_this.applicationName,const DeepCollectionEquality().hash(_this.scopes),_this.remembered,_this.authorizedAt,_this.activeSessions,_this.clientKind,_this.lastUsedAt,_this.clientHost);
}

@override
String toString() {
  final _this = this as AuthorizedApplicationDto;
  return 'AuthorizedApplicationDto(clientId: ${_this.clientId}, applicationName: ${_this.applicationName}, scopes: ${_this.scopes}, remembered: ${_this.remembered}, authorizedAt: ${_this.authorizedAt}, activeSessions: ${_this.activeSessions}, clientKind: ${_this.clientKind}, lastUsedAt: ${_this.lastUsedAt}, clientHost: ${_this.clientHost})';
}


}

/// @nodoc
abstract mixin class $AuthorizedApplicationDtoCopyWith<$Res>  {
  factory $AuthorizedApplicationDtoCopyWith(AuthorizedApplicationDto value, $Res Function(AuthorizedApplicationDto) _then) = _$AuthorizedApplicationDtoCopyWithImpl;
@useResult
$Res call({
 String clientId, String applicationName, List<OAuthScope> scopes, bool remembered, String authorizedAt, int activeSessions, String clientKind, String? lastUsedAt, String? clientHost
});




}
/// @nodoc
class _$AuthorizedApplicationDtoCopyWithImpl<$Res>
    implements $AuthorizedApplicationDtoCopyWith<$Res> {
  _$AuthorizedApplicationDtoCopyWithImpl(this._self, this._then);

  final AuthorizedApplicationDto _self;
  final $Res Function(AuthorizedApplicationDto) _then;

/// Create a copy of AuthorizedApplicationDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? clientId = null,Object? applicationName = null,Object? scopes = null,Object? remembered = null,Object? authorizedAt = null,Object? activeSessions = null,Object? clientKind = null,Object? lastUsedAt = freezed,Object? clientHost = freezed,}) {
  return _then(AuthorizedApplicationDto(
clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,applicationName: null == applicationName ? _self.applicationName : applicationName // ignore: cast_nullable_to_non_nullable
as String,scopes: null == scopes ? _self.scopes : scopes // ignore: cast_nullable_to_non_nullable
as List<OAuthScope>,remembered: null == remembered ? _self.remembered : remembered // ignore: cast_nullable_to_non_nullable
as bool,authorizedAt: null == authorizedAt ? _self.authorizedAt : authorizedAt // ignore: cast_nullable_to_non_nullable
as String,activeSessions: null == activeSessions ? _self.activeSessions : activeSessions // ignore: cast_nullable_to_non_nullable
as int,clientKind: null == clientKind ? _self.clientKind : clientKind // ignore: cast_nullable_to_non_nullable
as String,lastUsedAt: freezed == lastUsedAt ? _self.lastUsedAt : lastUsedAt // ignore: cast_nullable_to_non_nullable
as String?,clientHost: freezed == clientHost ? _self.clientHost : clientHost // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [AuthorizedApplicationDto].
extension AuthorizedApplicationDtoPatterns on AuthorizedApplicationDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _AuthorizedApplicationDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _AuthorizedApplicationDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _AuthorizedApplicationDto value)  $default,){
final _that = this;
switch (_that) {
case _AuthorizedApplicationDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _AuthorizedApplicationDto value)?  $default,){
final _that = this;
switch (_that) {
case _AuthorizedApplicationDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String clientId,  String applicationName,  List<OAuthScope> scopes,  bool remembered,  String authorizedAt,  int activeSessions,  String clientKind,  String? lastUsedAt,  String? clientHost)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _AuthorizedApplicationDto() when $default != null:
return $default(_that.clientId,_that.applicationName,_that.scopes,_that.remembered,_that.authorizedAt,_that.activeSessions,_that.clientKind,_that.lastUsedAt,_that.clientHost);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String clientId,  String applicationName,  List<OAuthScope> scopes,  bool remembered,  String authorizedAt,  int activeSessions,  String clientKind,  String? lastUsedAt,  String? clientHost)  $default,) {final _that = this;
switch (_that) {
case _AuthorizedApplicationDto():
return $default(_that.clientId,_that.applicationName,_that.scopes,_that.remembered,_that.authorizedAt,_that.activeSessions,_that.clientKind,_that.lastUsedAt,_that.clientHost);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String clientId,  String applicationName,  List<OAuthScope> scopes,  bool remembered,  String authorizedAt,  int activeSessions,  String clientKind,  String? lastUsedAt,  String? clientHost)?  $default,) {final _that = this;
switch (_that) {
case _AuthorizedApplicationDto() when $default != null:
return $default(_that.clientId,_that.applicationName,_that.scopes,_that.remembered,_that.authorizedAt,_that.activeSessions,_that.clientKind,_that.lastUsedAt,_that.clientHost);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _AuthorizedApplicationDto implements AuthorizedApplicationDto {
  const _AuthorizedApplicationDto({required this.clientId, required this.applicationName, required  List<OAuthScope> scopes, required this.remembered, required this.authorizedAt, required this.activeSessions, required this.clientKind, this.lastUsedAt, this.clientHost}): _scopes = scopes;
  factory _AuthorizedApplicationDto.fromJson(Map<String, dynamic> json) => _$AuthorizedApplicationDtoFromJson(json);

/// Public client_id of the application
@override final  String clientId;
/// The name its owner registered, not verified by the platform; the client_id for an application deleted and not swept yet
@override final  String applicationName;
/// What the user accepted, in the canonical order; without a remembered consent, the union of what its live accesses hold
 final  List<OAuthScope> _scopes;
/// What the user accepted, in the canonical order; without a remembered consent, the union of what its live accesses hold
@override List<OAuthScope> get scopes {
  if (_scopes is EqualUnmodifiableListView) return _scopes;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_scopes);
}

/// Whether a consent is remembered: false for an access opened before the scopes existed or by an app 1.0.0 to 1.3.5, which will ask again
@override final  bool remembered;
/// The first consent, else the oldest live access of the application
@override final  String authorizedAt;
/// Live accesses of this application for this user
@override final  int activeSessions;
/// REGISTERED: declared by a member, not vetted; BUILTIN: the platform's own local MCP package; METADATA_DOCUMENT: described by the document its client_id points to, not vetted
@override final  String clientKind;
/// The most recent use of the consent or of a live access
@override final  String? lastUsedAt;
/// METADATA_DOCUMENT only: the host serving the document describing the application
@override final  String? clientHost;

/// Create a copy of AuthorizedApplicationDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$AuthorizedApplicationDtoCopyWith<_AuthorizedApplicationDto> get copyWith => __$AuthorizedApplicationDtoCopyWithImpl<_AuthorizedApplicationDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$AuthorizedApplicationDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _AuthorizedApplicationDto&&(identical(other.clientId, clientId) || other.clientId == clientId)&&(identical(other.applicationName, applicationName) || other.applicationName == applicationName)&&const DeepCollectionEquality().equals(other.scopes, _scopes)&&(identical(other.remembered, remembered) || other.remembered == remembered)&&(identical(other.authorizedAt, authorizedAt) || other.authorizedAt == authorizedAt)&&(identical(other.activeSessions, activeSessions) || other.activeSessions == activeSessions)&&(identical(other.clientKind, clientKind) || other.clientKind == clientKind)&&(identical(other.lastUsedAt, lastUsedAt) || other.lastUsedAt == lastUsedAt)&&(identical(other.clientHost, clientHost) || other.clientHost == clientHost));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,clientId,applicationName,const DeepCollectionEquality().hash(_scopes),remembered,authorizedAt,activeSessions,clientKind,lastUsedAt,clientHost);
}

@override
String toString() {
    return 'AuthorizedApplicationDto(clientId: $clientId, applicationName: $applicationName, scopes: $scopes, remembered: $remembered, authorizedAt: $authorizedAt, activeSessions: $activeSessions, clientKind: $clientKind, lastUsedAt: $lastUsedAt, clientHost: $clientHost)';
}


}

/// @nodoc
abstract mixin class _$AuthorizedApplicationDtoCopyWith<$Res> implements $AuthorizedApplicationDtoCopyWith<$Res> {
  factory _$AuthorizedApplicationDtoCopyWith(_AuthorizedApplicationDto value, $Res Function(_AuthorizedApplicationDto) _then) = __$AuthorizedApplicationDtoCopyWithImpl;
@override @useResult
$Res call({
 String clientId, String applicationName, List<OAuthScope> scopes, bool remembered, String authorizedAt, int activeSessions, String clientKind, String? lastUsedAt, String? clientHost
});




}
/// @nodoc
class __$AuthorizedApplicationDtoCopyWithImpl<$Res>
    implements _$AuthorizedApplicationDtoCopyWith<$Res> {
  __$AuthorizedApplicationDtoCopyWithImpl(this._self, this._then);

  final _AuthorizedApplicationDto _self;
  final $Res Function(_AuthorizedApplicationDto) _then;

/// Create a copy of AuthorizedApplicationDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? clientId = null,Object? applicationName = null,Object? scopes = null,Object? remembered = null,Object? authorizedAt = null,Object? activeSessions = null,Object? clientKind = null,Object? lastUsedAt = freezed,Object? clientHost = freezed,}) {
  return _then(_AuthorizedApplicationDto(
clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,applicationName: null == applicationName ? _self.applicationName : applicationName // ignore: cast_nullable_to_non_nullable
as String,scopes: null == scopes ? _self._scopes : scopes // ignore: cast_nullable_to_non_nullable
as List<OAuthScope>,remembered: null == remembered ? _self.remembered : remembered // ignore: cast_nullable_to_non_nullable
as bool,authorizedAt: null == authorizedAt ? _self.authorizedAt : authorizedAt // ignore: cast_nullable_to_non_nullable
as String,activeSessions: null == activeSessions ? _self.activeSessions : activeSessions // ignore: cast_nullable_to_non_nullable
as int,clientKind: null == clientKind ? _self.clientKind : clientKind // ignore: cast_nullable_to_non_nullable
as String,lastUsedAt: freezed == lastUsedAt ? _self.lastUsedAt : lastUsedAt // ignore: cast_nullable_to_non_nullable
as String?,clientHost: freezed == clientHost ? _self.clientHost : clientHost // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
