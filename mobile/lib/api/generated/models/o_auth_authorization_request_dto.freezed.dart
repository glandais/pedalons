// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'o_auth_authorization_request_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$OAuthAuthorizationRequestDto {

/// The application's public client_id
 String get clientId;/// The name its owner registered — not verified by the platform
 String get applicationName;/// The redirect_uri as sent, found among the registered ones
 String get redirectUri;/// The kind of the registered address it matched
 String get redirectKind;/// The scopes the application asks for, closed under the ladder read < participate < content < team_admin (asking for content gives read, participate and content), in the canonical order (docs/LEDGER_*.md API-270)
 List<OAuthScope> get scopes;/// Where « Refuser » sends the browser: redirect_uri with error=access_denied, state and iss (RFC 9207)
 String get denyRedirectUri;/// The scopes the member never accepted from this application: all of them without a remembered consent, else those the consent lacks. The screen marks them « new » when they are not all of scopes.
 List<OAuthScope> get newScopes;/// What to do: ASK shows the consent screen; ISSUE approves without a screen (POST /api/oauth/authorize with remembered=true); RETURN_ERROR sends the browser to errorRedirectUri without a click; OFFER_RETURN offers a card and a click to it, never an automatic redirect.
 String get decision;/// REGISTERED: declared by a member, not vetted; BUILTIN: the platform's own local MCP package; METADATA_DOCUMENT: described by the document its client_id points to, not vetted
 String get clientKind;/// Whether approving remembers the consent, so that the screen does not come back: only a declared application towards a plain https address
 bool get remembersConsent;/// redirect_uri with the error of prompt=none (login_required or consent_required), state and iss. Present with RETURN_ERROR and OFFER_RETURN, and as the fallback of ISSUE under prompt=none.
 String? get errorRedirectUri;/// METADATA_DOCUMENT only: the host serving the document, the only guarantee of the name
 String? get clientHost;/// The host the code goes to, for an http or https address; null for a private scheme
 String? get redirectHost;
/// Create a copy of OAuthAuthorizationRequestDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$OAuthAuthorizationRequestDtoCopyWith<OAuthAuthorizationRequestDto> get copyWith => _$OAuthAuthorizationRequestDtoCopyWithImpl<OAuthAuthorizationRequestDto>(this as OAuthAuthorizationRequestDto, _$identity);

  /// Serializes this OAuthAuthorizationRequestDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as OAuthAuthorizationRequestDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is OAuthAuthorizationRequestDto&&(identical(other.clientId, _this.clientId) || other.clientId == _this.clientId)&&(identical(other.applicationName, _this.applicationName) || other.applicationName == _this.applicationName)&&(identical(other.redirectUri, _this.redirectUri) || other.redirectUri == _this.redirectUri)&&(identical(other.redirectKind, _this.redirectKind) || other.redirectKind == _this.redirectKind)&&const DeepCollectionEquality().equals(other.scopes, _this.scopes)&&(identical(other.denyRedirectUri, _this.denyRedirectUri) || other.denyRedirectUri == _this.denyRedirectUri)&&const DeepCollectionEquality().equals(other.newScopes, _this.newScopes)&&(identical(other.decision, _this.decision) || other.decision == _this.decision)&&(identical(other.clientKind, _this.clientKind) || other.clientKind == _this.clientKind)&&(identical(other.remembersConsent, _this.remembersConsent) || other.remembersConsent == _this.remembersConsent)&&(identical(other.errorRedirectUri, _this.errorRedirectUri) || other.errorRedirectUri == _this.errorRedirectUri)&&(identical(other.clientHost, _this.clientHost) || other.clientHost == _this.clientHost)&&(identical(other.redirectHost, _this.redirectHost) || other.redirectHost == _this.redirectHost));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as OAuthAuthorizationRequestDto;
  return Object.hash(runtimeType,_this.clientId,_this.applicationName,_this.redirectUri,_this.redirectKind,const DeepCollectionEquality().hash(_this.scopes),_this.denyRedirectUri,const DeepCollectionEquality().hash(_this.newScopes),_this.decision,_this.clientKind,_this.remembersConsent,_this.errorRedirectUri,_this.clientHost,_this.redirectHost);
}

@override
String toString() {
  final _this = this as OAuthAuthorizationRequestDto;
  return 'OAuthAuthorizationRequestDto(clientId: ${_this.clientId}, applicationName: ${_this.applicationName}, redirectUri: ${_this.redirectUri}, redirectKind: ${_this.redirectKind}, scopes: ${_this.scopes}, denyRedirectUri: ${_this.denyRedirectUri}, newScopes: ${_this.newScopes}, decision: ${_this.decision}, clientKind: ${_this.clientKind}, remembersConsent: ${_this.remembersConsent}, errorRedirectUri: ${_this.errorRedirectUri}, clientHost: ${_this.clientHost}, redirectHost: ${_this.redirectHost})';
}


}

/// @nodoc
abstract mixin class $OAuthAuthorizationRequestDtoCopyWith<$Res>  {
  factory $OAuthAuthorizationRequestDtoCopyWith(OAuthAuthorizationRequestDto value, $Res Function(OAuthAuthorizationRequestDto) _then) = _$OAuthAuthorizationRequestDtoCopyWithImpl;
@useResult
$Res call({
 String clientId, String applicationName, String redirectUri, String redirectKind, List<OAuthScope> scopes, String denyRedirectUri, List<OAuthScope> newScopes, String decision, String clientKind, bool remembersConsent, String? errorRedirectUri, String? clientHost, String? redirectHost
});




}
/// @nodoc
class _$OAuthAuthorizationRequestDtoCopyWithImpl<$Res>
    implements $OAuthAuthorizationRequestDtoCopyWith<$Res> {
  _$OAuthAuthorizationRequestDtoCopyWithImpl(this._self, this._then);

  final OAuthAuthorizationRequestDto _self;
  final $Res Function(OAuthAuthorizationRequestDto) _then;

/// Create a copy of OAuthAuthorizationRequestDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? clientId = null,Object? applicationName = null,Object? redirectUri = null,Object? redirectKind = null,Object? scopes = null,Object? denyRedirectUri = null,Object? newScopes = null,Object? decision = null,Object? clientKind = null,Object? remembersConsent = null,Object? errorRedirectUri = freezed,Object? clientHost = freezed,Object? redirectHost = freezed,}) {
  return _then(OAuthAuthorizationRequestDto(
clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,applicationName: null == applicationName ? _self.applicationName : applicationName // ignore: cast_nullable_to_non_nullable
as String,redirectUri: null == redirectUri ? _self.redirectUri : redirectUri // ignore: cast_nullable_to_non_nullable
as String,redirectKind: null == redirectKind ? _self.redirectKind : redirectKind // ignore: cast_nullable_to_non_nullable
as String,scopes: null == scopes ? _self.scopes : scopes // ignore: cast_nullable_to_non_nullable
as List<OAuthScope>,denyRedirectUri: null == denyRedirectUri ? _self.denyRedirectUri : denyRedirectUri // ignore: cast_nullable_to_non_nullable
as String,newScopes: null == newScopes ? _self.newScopes : newScopes // ignore: cast_nullable_to_non_nullable
as List<OAuthScope>,decision: null == decision ? _self.decision : decision // ignore: cast_nullable_to_non_nullable
as String,clientKind: null == clientKind ? _self.clientKind : clientKind // ignore: cast_nullable_to_non_nullable
as String,remembersConsent: null == remembersConsent ? _self.remembersConsent : remembersConsent // ignore: cast_nullable_to_non_nullable
as bool,errorRedirectUri: freezed == errorRedirectUri ? _self.errorRedirectUri : errorRedirectUri // ignore: cast_nullable_to_non_nullable
as String?,clientHost: freezed == clientHost ? _self.clientHost : clientHost // ignore: cast_nullable_to_non_nullable
as String?,redirectHost: freezed == redirectHost ? _self.redirectHost : redirectHost // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [OAuthAuthorizationRequestDto].
extension OAuthAuthorizationRequestDtoPatterns on OAuthAuthorizationRequestDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _OAuthAuthorizationRequestDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _OAuthAuthorizationRequestDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _OAuthAuthorizationRequestDto value)  $default,){
final _that = this;
switch (_that) {
case _OAuthAuthorizationRequestDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _OAuthAuthorizationRequestDto value)?  $default,){
final _that = this;
switch (_that) {
case _OAuthAuthorizationRequestDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String clientId,  String applicationName,  String redirectUri,  String redirectKind,  List<OAuthScope> scopes,  String denyRedirectUri,  List<OAuthScope> newScopes,  String decision,  String clientKind,  bool remembersConsent,  String? errorRedirectUri,  String? clientHost,  String? redirectHost)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _OAuthAuthorizationRequestDto() when $default != null:
return $default(_that.clientId,_that.applicationName,_that.redirectUri,_that.redirectKind,_that.scopes,_that.denyRedirectUri,_that.newScopes,_that.decision,_that.clientKind,_that.remembersConsent,_that.errorRedirectUri,_that.clientHost,_that.redirectHost);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String clientId,  String applicationName,  String redirectUri,  String redirectKind,  List<OAuthScope> scopes,  String denyRedirectUri,  List<OAuthScope> newScopes,  String decision,  String clientKind,  bool remembersConsent,  String? errorRedirectUri,  String? clientHost,  String? redirectHost)  $default,) {final _that = this;
switch (_that) {
case _OAuthAuthorizationRequestDto():
return $default(_that.clientId,_that.applicationName,_that.redirectUri,_that.redirectKind,_that.scopes,_that.denyRedirectUri,_that.newScopes,_that.decision,_that.clientKind,_that.remembersConsent,_that.errorRedirectUri,_that.clientHost,_that.redirectHost);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String clientId,  String applicationName,  String redirectUri,  String redirectKind,  List<OAuthScope> scopes,  String denyRedirectUri,  List<OAuthScope> newScopes,  String decision,  String clientKind,  bool remembersConsent,  String? errorRedirectUri,  String? clientHost,  String? redirectHost)?  $default,) {final _that = this;
switch (_that) {
case _OAuthAuthorizationRequestDto() when $default != null:
return $default(_that.clientId,_that.applicationName,_that.redirectUri,_that.redirectKind,_that.scopes,_that.denyRedirectUri,_that.newScopes,_that.decision,_that.clientKind,_that.remembersConsent,_that.errorRedirectUri,_that.clientHost,_that.redirectHost);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _OAuthAuthorizationRequestDto implements OAuthAuthorizationRequestDto {
  const _OAuthAuthorizationRequestDto({required this.clientId, required this.applicationName, required this.redirectUri, required this.redirectKind, required  List<OAuthScope> scopes, required this.denyRedirectUri, required  List<OAuthScope> newScopes, required this.decision, required this.clientKind, required this.remembersConsent, this.errorRedirectUri, this.clientHost, this.redirectHost}): _scopes = scopes,_newScopes = newScopes;
  factory _OAuthAuthorizationRequestDto.fromJson(Map<String, dynamic> json) => _$OAuthAuthorizationRequestDtoFromJson(json);

/// The application's public client_id
@override final  String clientId;
/// The name its owner registered — not verified by the platform
@override final  String applicationName;
/// The redirect_uri as sent, found among the registered ones
@override final  String redirectUri;
/// The kind of the registered address it matched
@override final  String redirectKind;
/// The scopes the application asks for, closed under the ladder read < participate < content < team_admin (asking for content gives read, participate and content), in the canonical order (docs/LEDGER_*.md API-270)
 final  List<OAuthScope> _scopes;
/// The scopes the application asks for, closed under the ladder read < participate < content < team_admin (asking for content gives read, participate and content), in the canonical order (docs/LEDGER_*.md API-270)
@override List<OAuthScope> get scopes {
  if (_scopes is EqualUnmodifiableListView) return _scopes;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_scopes);
}

/// Where « Refuser » sends the browser: redirect_uri with error=access_denied, state and iss (RFC 9207)
@override final  String denyRedirectUri;
/// The scopes the member never accepted from this application: all of them without a remembered consent, else those the consent lacks. The screen marks them « new » when they are not all of scopes.
 final  List<OAuthScope> _newScopes;
/// The scopes the member never accepted from this application: all of them without a remembered consent, else those the consent lacks. The screen marks them « new » when they are not all of scopes.
@override List<OAuthScope> get newScopes {
  if (_newScopes is EqualUnmodifiableListView) return _newScopes;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_newScopes);
}

/// What to do: ASK shows the consent screen; ISSUE approves without a screen (POST /api/oauth/authorize with remembered=true); RETURN_ERROR sends the browser to errorRedirectUri without a click; OFFER_RETURN offers a card and a click to it, never an automatic redirect.
@override final  String decision;
/// REGISTERED: declared by a member, not vetted; BUILTIN: the platform's own local MCP package; METADATA_DOCUMENT: described by the document its client_id points to, not vetted
@override final  String clientKind;
/// Whether approving remembers the consent, so that the screen does not come back: only a declared application towards a plain https address
@override final  bool remembersConsent;
/// redirect_uri with the error of prompt=none (login_required or consent_required), state and iss. Present with RETURN_ERROR and OFFER_RETURN, and as the fallback of ISSUE under prompt=none.
@override final  String? errorRedirectUri;
/// METADATA_DOCUMENT only: the host serving the document, the only guarantee of the name
@override final  String? clientHost;
/// The host the code goes to, for an http or https address; null for a private scheme
@override final  String? redirectHost;

/// Create a copy of OAuthAuthorizationRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$OAuthAuthorizationRequestDtoCopyWith<_OAuthAuthorizationRequestDto> get copyWith => __$OAuthAuthorizationRequestDtoCopyWithImpl<_OAuthAuthorizationRequestDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$OAuthAuthorizationRequestDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _OAuthAuthorizationRequestDto&&(identical(other.clientId, clientId) || other.clientId == clientId)&&(identical(other.applicationName, applicationName) || other.applicationName == applicationName)&&(identical(other.redirectUri, redirectUri) || other.redirectUri == redirectUri)&&(identical(other.redirectKind, redirectKind) || other.redirectKind == redirectKind)&&const DeepCollectionEquality().equals(other.scopes, _scopes)&&(identical(other.denyRedirectUri, denyRedirectUri) || other.denyRedirectUri == denyRedirectUri)&&const DeepCollectionEquality().equals(other.newScopes, _newScopes)&&(identical(other.decision, decision) || other.decision == decision)&&(identical(other.clientKind, clientKind) || other.clientKind == clientKind)&&(identical(other.remembersConsent, remembersConsent) || other.remembersConsent == remembersConsent)&&(identical(other.errorRedirectUri, errorRedirectUri) || other.errorRedirectUri == errorRedirectUri)&&(identical(other.clientHost, clientHost) || other.clientHost == clientHost)&&(identical(other.redirectHost, redirectHost) || other.redirectHost == redirectHost));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,clientId,applicationName,redirectUri,redirectKind,const DeepCollectionEquality().hash(_scopes),denyRedirectUri,const DeepCollectionEquality().hash(_newScopes),decision,clientKind,remembersConsent,errorRedirectUri,clientHost,redirectHost);
}

@override
String toString() {
    return 'OAuthAuthorizationRequestDto(clientId: $clientId, applicationName: $applicationName, redirectUri: $redirectUri, redirectKind: $redirectKind, scopes: $scopes, denyRedirectUri: $denyRedirectUri, newScopes: $newScopes, decision: $decision, clientKind: $clientKind, remembersConsent: $remembersConsent, errorRedirectUri: $errorRedirectUri, clientHost: $clientHost, redirectHost: $redirectHost)';
}


}

/// @nodoc
abstract mixin class _$OAuthAuthorizationRequestDtoCopyWith<$Res> implements $OAuthAuthorizationRequestDtoCopyWith<$Res> {
  factory _$OAuthAuthorizationRequestDtoCopyWith(_OAuthAuthorizationRequestDto value, $Res Function(_OAuthAuthorizationRequestDto) _then) = __$OAuthAuthorizationRequestDtoCopyWithImpl;
@override @useResult
$Res call({
 String clientId, String applicationName, String redirectUri, String redirectKind, List<OAuthScope> scopes, String denyRedirectUri, List<OAuthScope> newScopes, String decision, String clientKind, bool remembersConsent, String? errorRedirectUri, String? clientHost, String? redirectHost
});




}
/// @nodoc
class __$OAuthAuthorizationRequestDtoCopyWithImpl<$Res>
    implements _$OAuthAuthorizationRequestDtoCopyWith<$Res> {
  __$OAuthAuthorizationRequestDtoCopyWithImpl(this._self, this._then);

  final _OAuthAuthorizationRequestDto _self;
  final $Res Function(_OAuthAuthorizationRequestDto) _then;

/// Create a copy of OAuthAuthorizationRequestDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? clientId = null,Object? applicationName = null,Object? redirectUri = null,Object? redirectKind = null,Object? scopes = null,Object? denyRedirectUri = null,Object? newScopes = null,Object? decision = null,Object? clientKind = null,Object? remembersConsent = null,Object? errorRedirectUri = freezed,Object? clientHost = freezed,Object? redirectHost = freezed,}) {
  return _then(_OAuthAuthorizationRequestDto(
clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,applicationName: null == applicationName ? _self.applicationName : applicationName // ignore: cast_nullable_to_non_nullable
as String,redirectUri: null == redirectUri ? _self.redirectUri : redirectUri // ignore: cast_nullable_to_non_nullable
as String,redirectKind: null == redirectKind ? _self.redirectKind : redirectKind // ignore: cast_nullable_to_non_nullable
as String,scopes: null == scopes ? _self._scopes : scopes // ignore: cast_nullable_to_non_nullable
as List<OAuthScope>,denyRedirectUri: null == denyRedirectUri ? _self.denyRedirectUri : denyRedirectUri // ignore: cast_nullable_to_non_nullable
as String,newScopes: null == newScopes ? _self._newScopes : newScopes // ignore: cast_nullable_to_non_nullable
as List<OAuthScope>,decision: null == decision ? _self.decision : decision // ignore: cast_nullable_to_non_nullable
as String,clientKind: null == clientKind ? _self.clientKind : clientKind // ignore: cast_nullable_to_non_nullable
as String,remembersConsent: null == remembersConsent ? _self.remembersConsent : remembersConsent // ignore: cast_nullable_to_non_nullable
as bool,errorRedirectUri: freezed == errorRedirectUri ? _self.errorRedirectUri : errorRedirectUri // ignore: cast_nullable_to_non_nullable
as String?,clientHost: freezed == clientHost ? _self.clientHost : clientHost // ignore: cast_nullable_to_non_nullable
as String?,redirectHost: freezed == redirectHost ? _self.redirectHost : redirectHost // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
