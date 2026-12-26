// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'o_auth_server_metadata.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$OAuthServerMetadata {

/// The issuer: the site's URL, the iss of every token
 String get issuer;/// The site's consent page
@JsonKey(name: 'authorization_endpoint') String get authorizationEndpoint;/// Token endpoint
@JsonKey(name: 'token_endpoint') String get tokenEndpoint;/// UserInfo endpoint
@JsonKey(name: 'userinfo_endpoint') String get userinfoEndpoint;/// The public signing keys
@JsonKey(name: 'jwks_uri') String get jwksUri;/// Revocation endpoint (RFC 7009)
@JsonKey(name: 'revocation_endpoint') String get revocationEndpoint;/// The seven scopes: openid, profile, email, read, participate, content, team_admin
@JsonKey(name: 'scopes_supported') List<String> get scopesSupported;/// The prompt values handled: none, login and consent
@JsonKey(name: 'prompt_values_supported') List<String> get promptValuesSupported;/// Response types
@JsonKey(name: 'response_types_supported') List<String> get responseTypesSupported;/// Response modes
@JsonKey(name: 'response_modes_supported') List<String> get responseModesSupported;/// Grant types
@JsonKey(name: 'grant_types_supported') List<String> get grantTypesSupported;/// PKCE methods
@JsonKey(name: 'code_challenge_methods_supported') List<String> get codeChallengeMethodsSupported;/// Client authentication at the token endpoint
@JsonKey(name: 'token_endpoint_auth_methods_supported') List<String> get tokenEndpointAuthMethodsSupported;/// Client authentication at the revocation endpoint
@JsonKey(name: 'revocation_endpoint_auth_methods_supported') List<String> get revocationEndpointAuthMethodsSupported;/// Subject types
@JsonKey(name: 'subject_types_supported') List<String> get subjectTypesSupported;/// id_token signing algorithms
@JsonKey(name: 'id_token_signing_alg_values_supported') List<String> get idTokenSigningAlgValuesSupported;/// Claims
@JsonKey(name: 'claims_supported') List<String> get claimsSupported;/// Always false
@JsonKey(name: 'request_parameter_supported') bool get requestParameterSupported;/// Always false
@JsonKey(name: 'request_uri_parameter_supported') bool get requestUriParameterSupported;/// Always false
@JsonKey(name: 'claims_parameter_supported') bool get claimsParameterSupported;/// Always true: the response carries iss (RFC 9207)
@JsonKey(name: 'authorization_response_iss_parameter_supported') bool get authorizationResponseIssParameterSupported;/// Whether a client_id may be the https URL of its metadata document (draft-ietf-oauth-client-id-metadata-document)
@JsonKey(name: 'client_id_metadata_document_supported') bool get clientIdMetadataDocumentSupported;
/// Create a copy of OAuthServerMetadata
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$OAuthServerMetadataCopyWith<OAuthServerMetadata> get copyWith => _$OAuthServerMetadataCopyWithImpl<OAuthServerMetadata>(this as OAuthServerMetadata, _$identity);

  /// Serializes this OAuthServerMetadata to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as OAuthServerMetadata;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is OAuthServerMetadata&&(identical(other.issuer, _this.issuer) || other.issuer == _this.issuer)&&(identical(other.authorizationEndpoint, _this.authorizationEndpoint) || other.authorizationEndpoint == _this.authorizationEndpoint)&&(identical(other.tokenEndpoint, _this.tokenEndpoint) || other.tokenEndpoint == _this.tokenEndpoint)&&(identical(other.userinfoEndpoint, _this.userinfoEndpoint) || other.userinfoEndpoint == _this.userinfoEndpoint)&&(identical(other.jwksUri, _this.jwksUri) || other.jwksUri == _this.jwksUri)&&(identical(other.revocationEndpoint, _this.revocationEndpoint) || other.revocationEndpoint == _this.revocationEndpoint)&&const DeepCollectionEquality().equals(other.scopesSupported, _this.scopesSupported)&&const DeepCollectionEquality().equals(other.promptValuesSupported, _this.promptValuesSupported)&&const DeepCollectionEquality().equals(other.responseTypesSupported, _this.responseTypesSupported)&&const DeepCollectionEquality().equals(other.responseModesSupported, _this.responseModesSupported)&&const DeepCollectionEquality().equals(other.grantTypesSupported, _this.grantTypesSupported)&&const DeepCollectionEquality().equals(other.codeChallengeMethodsSupported, _this.codeChallengeMethodsSupported)&&const DeepCollectionEquality().equals(other.tokenEndpointAuthMethodsSupported, _this.tokenEndpointAuthMethodsSupported)&&const DeepCollectionEquality().equals(other.revocationEndpointAuthMethodsSupported, _this.revocationEndpointAuthMethodsSupported)&&const DeepCollectionEquality().equals(other.subjectTypesSupported, _this.subjectTypesSupported)&&const DeepCollectionEquality().equals(other.idTokenSigningAlgValuesSupported, _this.idTokenSigningAlgValuesSupported)&&const DeepCollectionEquality().equals(other.claimsSupported, _this.claimsSupported)&&(identical(other.requestParameterSupported, _this.requestParameterSupported) || other.requestParameterSupported == _this.requestParameterSupported)&&(identical(other.requestUriParameterSupported, _this.requestUriParameterSupported) || other.requestUriParameterSupported == _this.requestUriParameterSupported)&&(identical(other.claimsParameterSupported, _this.claimsParameterSupported) || other.claimsParameterSupported == _this.claimsParameterSupported)&&(identical(other.authorizationResponseIssParameterSupported, _this.authorizationResponseIssParameterSupported) || other.authorizationResponseIssParameterSupported == _this.authorizationResponseIssParameterSupported)&&(identical(other.clientIdMetadataDocumentSupported, _this.clientIdMetadataDocumentSupported) || other.clientIdMetadataDocumentSupported == _this.clientIdMetadataDocumentSupported));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as OAuthServerMetadata;
  return Object.hashAll([runtimeType,_this.issuer,_this.authorizationEndpoint,_this.tokenEndpoint,_this.userinfoEndpoint,_this.jwksUri,_this.revocationEndpoint,const DeepCollectionEquality().hash(_this.scopesSupported),const DeepCollectionEquality().hash(_this.promptValuesSupported),const DeepCollectionEquality().hash(_this.responseTypesSupported),const DeepCollectionEquality().hash(_this.responseModesSupported),const DeepCollectionEquality().hash(_this.grantTypesSupported),const DeepCollectionEquality().hash(_this.codeChallengeMethodsSupported),const DeepCollectionEquality().hash(_this.tokenEndpointAuthMethodsSupported),const DeepCollectionEquality().hash(_this.revocationEndpointAuthMethodsSupported),const DeepCollectionEquality().hash(_this.subjectTypesSupported),const DeepCollectionEquality().hash(_this.idTokenSigningAlgValuesSupported),const DeepCollectionEquality().hash(_this.claimsSupported),_this.requestParameterSupported,_this.requestUriParameterSupported,_this.claimsParameterSupported,_this.authorizationResponseIssParameterSupported,_this.clientIdMetadataDocumentSupported]);
}

@override
String toString() {
  final _this = this as OAuthServerMetadata;
  return 'OAuthServerMetadata(issuer: ${_this.issuer}, authorizationEndpoint: ${_this.authorizationEndpoint}, tokenEndpoint: ${_this.tokenEndpoint}, userinfoEndpoint: ${_this.userinfoEndpoint}, jwksUri: ${_this.jwksUri}, revocationEndpoint: ${_this.revocationEndpoint}, scopesSupported: ${_this.scopesSupported}, promptValuesSupported: ${_this.promptValuesSupported}, responseTypesSupported: ${_this.responseTypesSupported}, responseModesSupported: ${_this.responseModesSupported}, grantTypesSupported: ${_this.grantTypesSupported}, codeChallengeMethodsSupported: ${_this.codeChallengeMethodsSupported}, tokenEndpointAuthMethodsSupported: ${_this.tokenEndpointAuthMethodsSupported}, revocationEndpointAuthMethodsSupported: ${_this.revocationEndpointAuthMethodsSupported}, subjectTypesSupported: ${_this.subjectTypesSupported}, idTokenSigningAlgValuesSupported: ${_this.idTokenSigningAlgValuesSupported}, claimsSupported: ${_this.claimsSupported}, requestParameterSupported: ${_this.requestParameterSupported}, requestUriParameterSupported: ${_this.requestUriParameterSupported}, claimsParameterSupported: ${_this.claimsParameterSupported}, authorizationResponseIssParameterSupported: ${_this.authorizationResponseIssParameterSupported}, clientIdMetadataDocumentSupported: ${_this.clientIdMetadataDocumentSupported})';
}


}

/// @nodoc
abstract mixin class $OAuthServerMetadataCopyWith<$Res>  {
  factory $OAuthServerMetadataCopyWith(OAuthServerMetadata value, $Res Function(OAuthServerMetadata) _then) = _$OAuthServerMetadataCopyWithImpl;
@useResult
$Res call({
 String issuer,@JsonKey(name: 'authorization_endpoint') String authorizationEndpoint,@JsonKey(name: 'token_endpoint') String tokenEndpoint,@JsonKey(name: 'userinfo_endpoint') String userinfoEndpoint,@JsonKey(name: 'jwks_uri') String jwksUri,@JsonKey(name: 'revocation_endpoint') String revocationEndpoint,@JsonKey(name: 'scopes_supported') List<String> scopesSupported,@JsonKey(name: 'prompt_values_supported') List<String> promptValuesSupported,@JsonKey(name: 'response_types_supported') List<String> responseTypesSupported,@JsonKey(name: 'response_modes_supported') List<String> responseModesSupported,@JsonKey(name: 'grant_types_supported') List<String> grantTypesSupported,@JsonKey(name: 'code_challenge_methods_supported') List<String> codeChallengeMethodsSupported,@JsonKey(name: 'token_endpoint_auth_methods_supported') List<String> tokenEndpointAuthMethodsSupported,@JsonKey(name: 'revocation_endpoint_auth_methods_supported') List<String> revocationEndpointAuthMethodsSupported,@JsonKey(name: 'subject_types_supported') List<String> subjectTypesSupported,@JsonKey(name: 'id_token_signing_alg_values_supported') List<String> idTokenSigningAlgValuesSupported,@JsonKey(name: 'claims_supported') List<String> claimsSupported,@JsonKey(name: 'request_parameter_supported') bool requestParameterSupported,@JsonKey(name: 'request_uri_parameter_supported') bool requestUriParameterSupported,@JsonKey(name: 'claims_parameter_supported') bool claimsParameterSupported,@JsonKey(name: 'authorization_response_iss_parameter_supported') bool authorizationResponseIssParameterSupported,@JsonKey(name: 'client_id_metadata_document_supported') bool clientIdMetadataDocumentSupported
});




}
/// @nodoc
class _$OAuthServerMetadataCopyWithImpl<$Res>
    implements $OAuthServerMetadataCopyWith<$Res> {
  _$OAuthServerMetadataCopyWithImpl(this._self, this._then);

  final OAuthServerMetadata _self;
  final $Res Function(OAuthServerMetadata) _then;

/// Create a copy of OAuthServerMetadata
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? issuer = null,Object? authorizationEndpoint = null,Object? tokenEndpoint = null,Object? userinfoEndpoint = null,Object? jwksUri = null,Object? revocationEndpoint = null,Object? scopesSupported = null,Object? promptValuesSupported = null,Object? responseTypesSupported = null,Object? responseModesSupported = null,Object? grantTypesSupported = null,Object? codeChallengeMethodsSupported = null,Object? tokenEndpointAuthMethodsSupported = null,Object? revocationEndpointAuthMethodsSupported = null,Object? subjectTypesSupported = null,Object? idTokenSigningAlgValuesSupported = null,Object? claimsSupported = null,Object? requestParameterSupported = null,Object? requestUriParameterSupported = null,Object? claimsParameterSupported = null,Object? authorizationResponseIssParameterSupported = null,Object? clientIdMetadataDocumentSupported = null,}) {
  return _then(OAuthServerMetadata(
issuer: null == issuer ? _self.issuer : issuer // ignore: cast_nullable_to_non_nullable
as String,authorizationEndpoint: null == authorizationEndpoint ? _self.authorizationEndpoint : authorizationEndpoint // ignore: cast_nullable_to_non_nullable
as String,tokenEndpoint: null == tokenEndpoint ? _self.tokenEndpoint : tokenEndpoint // ignore: cast_nullable_to_non_nullable
as String,userinfoEndpoint: null == userinfoEndpoint ? _self.userinfoEndpoint : userinfoEndpoint // ignore: cast_nullable_to_non_nullable
as String,jwksUri: null == jwksUri ? _self.jwksUri : jwksUri // ignore: cast_nullable_to_non_nullable
as String,revocationEndpoint: null == revocationEndpoint ? _self.revocationEndpoint : revocationEndpoint // ignore: cast_nullable_to_non_nullable
as String,scopesSupported: null == scopesSupported ? _self.scopesSupported : scopesSupported // ignore: cast_nullable_to_non_nullable
as List<String>,promptValuesSupported: null == promptValuesSupported ? _self.promptValuesSupported : promptValuesSupported // ignore: cast_nullable_to_non_nullable
as List<String>,responseTypesSupported: null == responseTypesSupported ? _self.responseTypesSupported : responseTypesSupported // ignore: cast_nullable_to_non_nullable
as List<String>,responseModesSupported: null == responseModesSupported ? _self.responseModesSupported : responseModesSupported // ignore: cast_nullable_to_non_nullable
as List<String>,grantTypesSupported: null == grantTypesSupported ? _self.grantTypesSupported : grantTypesSupported // ignore: cast_nullable_to_non_nullable
as List<String>,codeChallengeMethodsSupported: null == codeChallengeMethodsSupported ? _self.codeChallengeMethodsSupported : codeChallengeMethodsSupported // ignore: cast_nullable_to_non_nullable
as List<String>,tokenEndpointAuthMethodsSupported: null == tokenEndpointAuthMethodsSupported ? _self.tokenEndpointAuthMethodsSupported : tokenEndpointAuthMethodsSupported // ignore: cast_nullable_to_non_nullable
as List<String>,revocationEndpointAuthMethodsSupported: null == revocationEndpointAuthMethodsSupported ? _self.revocationEndpointAuthMethodsSupported : revocationEndpointAuthMethodsSupported // ignore: cast_nullable_to_non_nullable
as List<String>,subjectTypesSupported: null == subjectTypesSupported ? _self.subjectTypesSupported : subjectTypesSupported // ignore: cast_nullable_to_non_nullable
as List<String>,idTokenSigningAlgValuesSupported: null == idTokenSigningAlgValuesSupported ? _self.idTokenSigningAlgValuesSupported : idTokenSigningAlgValuesSupported // ignore: cast_nullable_to_non_nullable
as List<String>,claimsSupported: null == claimsSupported ? _self.claimsSupported : claimsSupported // ignore: cast_nullable_to_non_nullable
as List<String>,requestParameterSupported: null == requestParameterSupported ? _self.requestParameterSupported : requestParameterSupported // ignore: cast_nullable_to_non_nullable
as bool,requestUriParameterSupported: null == requestUriParameterSupported ? _self.requestUriParameterSupported : requestUriParameterSupported // ignore: cast_nullable_to_non_nullable
as bool,claimsParameterSupported: null == claimsParameterSupported ? _self.claimsParameterSupported : claimsParameterSupported // ignore: cast_nullable_to_non_nullable
as bool,authorizationResponseIssParameterSupported: null == authorizationResponseIssParameterSupported ? _self.authorizationResponseIssParameterSupported : authorizationResponseIssParameterSupported // ignore: cast_nullable_to_non_nullable
as bool,clientIdMetadataDocumentSupported: null == clientIdMetadataDocumentSupported ? _self.clientIdMetadataDocumentSupported : clientIdMetadataDocumentSupported // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [OAuthServerMetadata].
extension OAuthServerMetadataPatterns on OAuthServerMetadata {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _OAuthServerMetadata value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _OAuthServerMetadata() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _OAuthServerMetadata value)  $default,){
final _that = this;
switch (_that) {
case _OAuthServerMetadata():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _OAuthServerMetadata value)?  $default,){
final _that = this;
switch (_that) {
case _OAuthServerMetadata() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String issuer, @JsonKey(name: 'authorization_endpoint')  String authorizationEndpoint, @JsonKey(name: 'token_endpoint')  String tokenEndpoint, @JsonKey(name: 'userinfo_endpoint')  String userinfoEndpoint, @JsonKey(name: 'jwks_uri')  String jwksUri, @JsonKey(name: 'revocation_endpoint')  String revocationEndpoint, @JsonKey(name: 'scopes_supported')  List<String> scopesSupported, @JsonKey(name: 'prompt_values_supported')  List<String> promptValuesSupported, @JsonKey(name: 'response_types_supported')  List<String> responseTypesSupported, @JsonKey(name: 'response_modes_supported')  List<String> responseModesSupported, @JsonKey(name: 'grant_types_supported')  List<String> grantTypesSupported, @JsonKey(name: 'code_challenge_methods_supported')  List<String> codeChallengeMethodsSupported, @JsonKey(name: 'token_endpoint_auth_methods_supported')  List<String> tokenEndpointAuthMethodsSupported, @JsonKey(name: 'revocation_endpoint_auth_methods_supported')  List<String> revocationEndpointAuthMethodsSupported, @JsonKey(name: 'subject_types_supported')  List<String> subjectTypesSupported, @JsonKey(name: 'id_token_signing_alg_values_supported')  List<String> idTokenSigningAlgValuesSupported, @JsonKey(name: 'claims_supported')  List<String> claimsSupported, @JsonKey(name: 'request_parameter_supported')  bool requestParameterSupported, @JsonKey(name: 'request_uri_parameter_supported')  bool requestUriParameterSupported, @JsonKey(name: 'claims_parameter_supported')  bool claimsParameterSupported, @JsonKey(name: 'authorization_response_iss_parameter_supported')  bool authorizationResponseIssParameterSupported, @JsonKey(name: 'client_id_metadata_document_supported')  bool clientIdMetadataDocumentSupported)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _OAuthServerMetadata() when $default != null:
return $default(_that.issuer,_that.authorizationEndpoint,_that.tokenEndpoint,_that.userinfoEndpoint,_that.jwksUri,_that.revocationEndpoint,_that.scopesSupported,_that.promptValuesSupported,_that.responseTypesSupported,_that.responseModesSupported,_that.grantTypesSupported,_that.codeChallengeMethodsSupported,_that.tokenEndpointAuthMethodsSupported,_that.revocationEndpointAuthMethodsSupported,_that.subjectTypesSupported,_that.idTokenSigningAlgValuesSupported,_that.claimsSupported,_that.requestParameterSupported,_that.requestUriParameterSupported,_that.claimsParameterSupported,_that.authorizationResponseIssParameterSupported,_that.clientIdMetadataDocumentSupported);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String issuer, @JsonKey(name: 'authorization_endpoint')  String authorizationEndpoint, @JsonKey(name: 'token_endpoint')  String tokenEndpoint, @JsonKey(name: 'userinfo_endpoint')  String userinfoEndpoint, @JsonKey(name: 'jwks_uri')  String jwksUri, @JsonKey(name: 'revocation_endpoint')  String revocationEndpoint, @JsonKey(name: 'scopes_supported')  List<String> scopesSupported, @JsonKey(name: 'prompt_values_supported')  List<String> promptValuesSupported, @JsonKey(name: 'response_types_supported')  List<String> responseTypesSupported, @JsonKey(name: 'response_modes_supported')  List<String> responseModesSupported, @JsonKey(name: 'grant_types_supported')  List<String> grantTypesSupported, @JsonKey(name: 'code_challenge_methods_supported')  List<String> codeChallengeMethodsSupported, @JsonKey(name: 'token_endpoint_auth_methods_supported')  List<String> tokenEndpointAuthMethodsSupported, @JsonKey(name: 'revocation_endpoint_auth_methods_supported')  List<String> revocationEndpointAuthMethodsSupported, @JsonKey(name: 'subject_types_supported')  List<String> subjectTypesSupported, @JsonKey(name: 'id_token_signing_alg_values_supported')  List<String> idTokenSigningAlgValuesSupported, @JsonKey(name: 'claims_supported')  List<String> claimsSupported, @JsonKey(name: 'request_parameter_supported')  bool requestParameterSupported, @JsonKey(name: 'request_uri_parameter_supported')  bool requestUriParameterSupported, @JsonKey(name: 'claims_parameter_supported')  bool claimsParameterSupported, @JsonKey(name: 'authorization_response_iss_parameter_supported')  bool authorizationResponseIssParameterSupported, @JsonKey(name: 'client_id_metadata_document_supported')  bool clientIdMetadataDocumentSupported)  $default,) {final _that = this;
switch (_that) {
case _OAuthServerMetadata():
return $default(_that.issuer,_that.authorizationEndpoint,_that.tokenEndpoint,_that.userinfoEndpoint,_that.jwksUri,_that.revocationEndpoint,_that.scopesSupported,_that.promptValuesSupported,_that.responseTypesSupported,_that.responseModesSupported,_that.grantTypesSupported,_that.codeChallengeMethodsSupported,_that.tokenEndpointAuthMethodsSupported,_that.revocationEndpointAuthMethodsSupported,_that.subjectTypesSupported,_that.idTokenSigningAlgValuesSupported,_that.claimsSupported,_that.requestParameterSupported,_that.requestUriParameterSupported,_that.claimsParameterSupported,_that.authorizationResponseIssParameterSupported,_that.clientIdMetadataDocumentSupported);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String issuer, @JsonKey(name: 'authorization_endpoint')  String authorizationEndpoint, @JsonKey(name: 'token_endpoint')  String tokenEndpoint, @JsonKey(name: 'userinfo_endpoint')  String userinfoEndpoint, @JsonKey(name: 'jwks_uri')  String jwksUri, @JsonKey(name: 'revocation_endpoint')  String revocationEndpoint, @JsonKey(name: 'scopes_supported')  List<String> scopesSupported, @JsonKey(name: 'prompt_values_supported')  List<String> promptValuesSupported, @JsonKey(name: 'response_types_supported')  List<String> responseTypesSupported, @JsonKey(name: 'response_modes_supported')  List<String> responseModesSupported, @JsonKey(name: 'grant_types_supported')  List<String> grantTypesSupported, @JsonKey(name: 'code_challenge_methods_supported')  List<String> codeChallengeMethodsSupported, @JsonKey(name: 'token_endpoint_auth_methods_supported')  List<String> tokenEndpointAuthMethodsSupported, @JsonKey(name: 'revocation_endpoint_auth_methods_supported')  List<String> revocationEndpointAuthMethodsSupported, @JsonKey(name: 'subject_types_supported')  List<String> subjectTypesSupported, @JsonKey(name: 'id_token_signing_alg_values_supported')  List<String> idTokenSigningAlgValuesSupported, @JsonKey(name: 'claims_supported')  List<String> claimsSupported, @JsonKey(name: 'request_parameter_supported')  bool requestParameterSupported, @JsonKey(name: 'request_uri_parameter_supported')  bool requestUriParameterSupported, @JsonKey(name: 'claims_parameter_supported')  bool claimsParameterSupported, @JsonKey(name: 'authorization_response_iss_parameter_supported')  bool authorizationResponseIssParameterSupported, @JsonKey(name: 'client_id_metadata_document_supported')  bool clientIdMetadataDocumentSupported)?  $default,) {final _that = this;
switch (_that) {
case _OAuthServerMetadata() when $default != null:
return $default(_that.issuer,_that.authorizationEndpoint,_that.tokenEndpoint,_that.userinfoEndpoint,_that.jwksUri,_that.revocationEndpoint,_that.scopesSupported,_that.promptValuesSupported,_that.responseTypesSupported,_that.responseModesSupported,_that.grantTypesSupported,_that.codeChallengeMethodsSupported,_that.tokenEndpointAuthMethodsSupported,_that.revocationEndpointAuthMethodsSupported,_that.subjectTypesSupported,_that.idTokenSigningAlgValuesSupported,_that.claimsSupported,_that.requestParameterSupported,_that.requestUriParameterSupported,_that.claimsParameterSupported,_that.authorizationResponseIssParameterSupported,_that.clientIdMetadataDocumentSupported);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _OAuthServerMetadata implements OAuthServerMetadata {
  const _OAuthServerMetadata({required this.issuer, @JsonKey(name: 'authorization_endpoint') required this.authorizationEndpoint, @JsonKey(name: 'token_endpoint') required this.tokenEndpoint, @JsonKey(name: 'userinfo_endpoint') required this.userinfoEndpoint, @JsonKey(name: 'jwks_uri') required this.jwksUri, @JsonKey(name: 'revocation_endpoint') required this.revocationEndpoint, @JsonKey(name: 'scopes_supported') required  List<String> scopesSupported, @JsonKey(name: 'prompt_values_supported') required  List<String> promptValuesSupported, @JsonKey(name: 'response_types_supported') required  List<String> responseTypesSupported, @JsonKey(name: 'response_modes_supported') required  List<String> responseModesSupported, @JsonKey(name: 'grant_types_supported') required  List<String> grantTypesSupported, @JsonKey(name: 'code_challenge_methods_supported') required  List<String> codeChallengeMethodsSupported, @JsonKey(name: 'token_endpoint_auth_methods_supported') required  List<String> tokenEndpointAuthMethodsSupported, @JsonKey(name: 'revocation_endpoint_auth_methods_supported') required  List<String> revocationEndpointAuthMethodsSupported, @JsonKey(name: 'subject_types_supported') required  List<String> subjectTypesSupported, @JsonKey(name: 'id_token_signing_alg_values_supported') required  List<String> idTokenSigningAlgValuesSupported, @JsonKey(name: 'claims_supported') required  List<String> claimsSupported, @JsonKey(name: 'request_parameter_supported') required this.requestParameterSupported, @JsonKey(name: 'request_uri_parameter_supported') required this.requestUriParameterSupported, @JsonKey(name: 'claims_parameter_supported') required this.claimsParameterSupported, @JsonKey(name: 'authorization_response_iss_parameter_supported') required this.authorizationResponseIssParameterSupported, @JsonKey(name: 'client_id_metadata_document_supported') required this.clientIdMetadataDocumentSupported}): _scopesSupported = scopesSupported,_promptValuesSupported = promptValuesSupported,_responseTypesSupported = responseTypesSupported,_responseModesSupported = responseModesSupported,_grantTypesSupported = grantTypesSupported,_codeChallengeMethodsSupported = codeChallengeMethodsSupported,_tokenEndpointAuthMethodsSupported = tokenEndpointAuthMethodsSupported,_revocationEndpointAuthMethodsSupported = revocationEndpointAuthMethodsSupported,_subjectTypesSupported = subjectTypesSupported,_idTokenSigningAlgValuesSupported = idTokenSigningAlgValuesSupported,_claimsSupported = claimsSupported;
  factory _OAuthServerMetadata.fromJson(Map<String, dynamic> json) => _$OAuthServerMetadataFromJson(json);

/// The issuer: the site's URL, the iss of every token
@override final  String issuer;
/// The site's consent page
@override@JsonKey(name: 'authorization_endpoint') final  String authorizationEndpoint;
/// Token endpoint
@override@JsonKey(name: 'token_endpoint') final  String tokenEndpoint;
/// UserInfo endpoint
@override@JsonKey(name: 'userinfo_endpoint') final  String userinfoEndpoint;
/// The public signing keys
@override@JsonKey(name: 'jwks_uri') final  String jwksUri;
/// Revocation endpoint (RFC 7009)
@override@JsonKey(name: 'revocation_endpoint') final  String revocationEndpoint;
/// The seven scopes: openid, profile, email, read, participate, content, team_admin
 final  List<String> _scopesSupported;
/// The seven scopes: openid, profile, email, read, participate, content, team_admin
@override@JsonKey(name: 'scopes_supported') List<String> get scopesSupported {
  if (_scopesSupported is EqualUnmodifiableListView) return _scopesSupported;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_scopesSupported);
}

/// The prompt values handled: none, login and consent
 final  List<String> _promptValuesSupported;
/// The prompt values handled: none, login and consent
@override@JsonKey(name: 'prompt_values_supported') List<String> get promptValuesSupported {
  if (_promptValuesSupported is EqualUnmodifiableListView) return _promptValuesSupported;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_promptValuesSupported);
}

/// Response types
 final  List<String> _responseTypesSupported;
/// Response types
@override@JsonKey(name: 'response_types_supported') List<String> get responseTypesSupported {
  if (_responseTypesSupported is EqualUnmodifiableListView) return _responseTypesSupported;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_responseTypesSupported);
}

/// Response modes
 final  List<String> _responseModesSupported;
/// Response modes
@override@JsonKey(name: 'response_modes_supported') List<String> get responseModesSupported {
  if (_responseModesSupported is EqualUnmodifiableListView) return _responseModesSupported;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_responseModesSupported);
}

/// Grant types
 final  List<String> _grantTypesSupported;
/// Grant types
@override@JsonKey(name: 'grant_types_supported') List<String> get grantTypesSupported {
  if (_grantTypesSupported is EqualUnmodifiableListView) return _grantTypesSupported;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_grantTypesSupported);
}

/// PKCE methods
 final  List<String> _codeChallengeMethodsSupported;
/// PKCE methods
@override@JsonKey(name: 'code_challenge_methods_supported') List<String> get codeChallengeMethodsSupported {
  if (_codeChallengeMethodsSupported is EqualUnmodifiableListView) return _codeChallengeMethodsSupported;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_codeChallengeMethodsSupported);
}

/// Client authentication at the token endpoint
 final  List<String> _tokenEndpointAuthMethodsSupported;
/// Client authentication at the token endpoint
@override@JsonKey(name: 'token_endpoint_auth_methods_supported') List<String> get tokenEndpointAuthMethodsSupported {
  if (_tokenEndpointAuthMethodsSupported is EqualUnmodifiableListView) return _tokenEndpointAuthMethodsSupported;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_tokenEndpointAuthMethodsSupported);
}

/// Client authentication at the revocation endpoint
 final  List<String> _revocationEndpointAuthMethodsSupported;
/// Client authentication at the revocation endpoint
@override@JsonKey(name: 'revocation_endpoint_auth_methods_supported') List<String> get revocationEndpointAuthMethodsSupported {
  if (_revocationEndpointAuthMethodsSupported is EqualUnmodifiableListView) return _revocationEndpointAuthMethodsSupported;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_revocationEndpointAuthMethodsSupported);
}

/// Subject types
 final  List<String> _subjectTypesSupported;
/// Subject types
@override@JsonKey(name: 'subject_types_supported') List<String> get subjectTypesSupported {
  if (_subjectTypesSupported is EqualUnmodifiableListView) return _subjectTypesSupported;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_subjectTypesSupported);
}

/// id_token signing algorithms
 final  List<String> _idTokenSigningAlgValuesSupported;
/// id_token signing algorithms
@override@JsonKey(name: 'id_token_signing_alg_values_supported') List<String> get idTokenSigningAlgValuesSupported {
  if (_idTokenSigningAlgValuesSupported is EqualUnmodifiableListView) return _idTokenSigningAlgValuesSupported;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_idTokenSigningAlgValuesSupported);
}

/// Claims
 final  List<String> _claimsSupported;
/// Claims
@override@JsonKey(name: 'claims_supported') List<String> get claimsSupported {
  if (_claimsSupported is EqualUnmodifiableListView) return _claimsSupported;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_claimsSupported);
}

/// Always false
@override@JsonKey(name: 'request_parameter_supported') final  bool requestParameterSupported;
/// Always false
@override@JsonKey(name: 'request_uri_parameter_supported') final  bool requestUriParameterSupported;
/// Always false
@override@JsonKey(name: 'claims_parameter_supported') final  bool claimsParameterSupported;
/// Always true: the response carries iss (RFC 9207)
@override@JsonKey(name: 'authorization_response_iss_parameter_supported') final  bool authorizationResponseIssParameterSupported;
/// Whether a client_id may be the https URL of its metadata document (draft-ietf-oauth-client-id-metadata-document)
@override@JsonKey(name: 'client_id_metadata_document_supported') final  bool clientIdMetadataDocumentSupported;

/// Create a copy of OAuthServerMetadata
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$OAuthServerMetadataCopyWith<_OAuthServerMetadata> get copyWith => __$OAuthServerMetadataCopyWithImpl<_OAuthServerMetadata>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$OAuthServerMetadataToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _OAuthServerMetadata&&(identical(other.issuer, issuer) || other.issuer == issuer)&&(identical(other.authorizationEndpoint, authorizationEndpoint) || other.authorizationEndpoint == authorizationEndpoint)&&(identical(other.tokenEndpoint, tokenEndpoint) || other.tokenEndpoint == tokenEndpoint)&&(identical(other.userinfoEndpoint, userinfoEndpoint) || other.userinfoEndpoint == userinfoEndpoint)&&(identical(other.jwksUri, jwksUri) || other.jwksUri == jwksUri)&&(identical(other.revocationEndpoint, revocationEndpoint) || other.revocationEndpoint == revocationEndpoint)&&const DeepCollectionEquality().equals(other.scopesSupported, _scopesSupported)&&const DeepCollectionEquality().equals(other.promptValuesSupported, _promptValuesSupported)&&const DeepCollectionEquality().equals(other.responseTypesSupported, _responseTypesSupported)&&const DeepCollectionEquality().equals(other.responseModesSupported, _responseModesSupported)&&const DeepCollectionEquality().equals(other.grantTypesSupported, _grantTypesSupported)&&const DeepCollectionEquality().equals(other.codeChallengeMethodsSupported, _codeChallengeMethodsSupported)&&const DeepCollectionEquality().equals(other.tokenEndpointAuthMethodsSupported, _tokenEndpointAuthMethodsSupported)&&const DeepCollectionEquality().equals(other.revocationEndpointAuthMethodsSupported, _revocationEndpointAuthMethodsSupported)&&const DeepCollectionEquality().equals(other.subjectTypesSupported, _subjectTypesSupported)&&const DeepCollectionEquality().equals(other.idTokenSigningAlgValuesSupported, _idTokenSigningAlgValuesSupported)&&const DeepCollectionEquality().equals(other.claimsSupported, _claimsSupported)&&(identical(other.requestParameterSupported, requestParameterSupported) || other.requestParameterSupported == requestParameterSupported)&&(identical(other.requestUriParameterSupported, requestUriParameterSupported) || other.requestUriParameterSupported == requestUriParameterSupported)&&(identical(other.claimsParameterSupported, claimsParameterSupported) || other.claimsParameterSupported == claimsParameterSupported)&&(identical(other.authorizationResponseIssParameterSupported, authorizationResponseIssParameterSupported) || other.authorizationResponseIssParameterSupported == authorizationResponseIssParameterSupported)&&(identical(other.clientIdMetadataDocumentSupported, clientIdMetadataDocumentSupported) || other.clientIdMetadataDocumentSupported == clientIdMetadataDocumentSupported));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hashAll([runtimeType,issuer,authorizationEndpoint,tokenEndpoint,userinfoEndpoint,jwksUri,revocationEndpoint,const DeepCollectionEquality().hash(_scopesSupported),const DeepCollectionEquality().hash(_promptValuesSupported),const DeepCollectionEquality().hash(_responseTypesSupported),const DeepCollectionEquality().hash(_responseModesSupported),const DeepCollectionEquality().hash(_grantTypesSupported),const DeepCollectionEquality().hash(_codeChallengeMethodsSupported),const DeepCollectionEquality().hash(_tokenEndpointAuthMethodsSupported),const DeepCollectionEquality().hash(_revocationEndpointAuthMethodsSupported),const DeepCollectionEquality().hash(_subjectTypesSupported),const DeepCollectionEquality().hash(_idTokenSigningAlgValuesSupported),const DeepCollectionEquality().hash(_claimsSupported),requestParameterSupported,requestUriParameterSupported,claimsParameterSupported,authorizationResponseIssParameterSupported,clientIdMetadataDocumentSupported]);
}

@override
String toString() {
    return 'OAuthServerMetadata(issuer: $issuer, authorizationEndpoint: $authorizationEndpoint, tokenEndpoint: $tokenEndpoint, userinfoEndpoint: $userinfoEndpoint, jwksUri: $jwksUri, revocationEndpoint: $revocationEndpoint, scopesSupported: $scopesSupported, promptValuesSupported: $promptValuesSupported, responseTypesSupported: $responseTypesSupported, responseModesSupported: $responseModesSupported, grantTypesSupported: $grantTypesSupported, codeChallengeMethodsSupported: $codeChallengeMethodsSupported, tokenEndpointAuthMethodsSupported: $tokenEndpointAuthMethodsSupported, revocationEndpointAuthMethodsSupported: $revocationEndpointAuthMethodsSupported, subjectTypesSupported: $subjectTypesSupported, idTokenSigningAlgValuesSupported: $idTokenSigningAlgValuesSupported, claimsSupported: $claimsSupported, requestParameterSupported: $requestParameterSupported, requestUriParameterSupported: $requestUriParameterSupported, claimsParameterSupported: $claimsParameterSupported, authorizationResponseIssParameterSupported: $authorizationResponseIssParameterSupported, clientIdMetadataDocumentSupported: $clientIdMetadataDocumentSupported)';
}


}

/// @nodoc
abstract mixin class _$OAuthServerMetadataCopyWith<$Res> implements $OAuthServerMetadataCopyWith<$Res> {
  factory _$OAuthServerMetadataCopyWith(_OAuthServerMetadata value, $Res Function(_OAuthServerMetadata) _then) = __$OAuthServerMetadataCopyWithImpl;
@override @useResult
$Res call({
 String issuer,@JsonKey(name: 'authorization_endpoint') String authorizationEndpoint,@JsonKey(name: 'token_endpoint') String tokenEndpoint,@JsonKey(name: 'userinfo_endpoint') String userinfoEndpoint,@JsonKey(name: 'jwks_uri') String jwksUri,@JsonKey(name: 'revocation_endpoint') String revocationEndpoint,@JsonKey(name: 'scopes_supported') List<String> scopesSupported,@JsonKey(name: 'prompt_values_supported') List<String> promptValuesSupported,@JsonKey(name: 'response_types_supported') List<String> responseTypesSupported,@JsonKey(name: 'response_modes_supported') List<String> responseModesSupported,@JsonKey(name: 'grant_types_supported') List<String> grantTypesSupported,@JsonKey(name: 'code_challenge_methods_supported') List<String> codeChallengeMethodsSupported,@JsonKey(name: 'token_endpoint_auth_methods_supported') List<String> tokenEndpointAuthMethodsSupported,@JsonKey(name: 'revocation_endpoint_auth_methods_supported') List<String> revocationEndpointAuthMethodsSupported,@JsonKey(name: 'subject_types_supported') List<String> subjectTypesSupported,@JsonKey(name: 'id_token_signing_alg_values_supported') List<String> idTokenSigningAlgValuesSupported,@JsonKey(name: 'claims_supported') List<String> claimsSupported,@JsonKey(name: 'request_parameter_supported') bool requestParameterSupported,@JsonKey(name: 'request_uri_parameter_supported') bool requestUriParameterSupported,@JsonKey(name: 'claims_parameter_supported') bool claimsParameterSupported,@JsonKey(name: 'authorization_response_iss_parameter_supported') bool authorizationResponseIssParameterSupported,@JsonKey(name: 'client_id_metadata_document_supported') bool clientIdMetadataDocumentSupported
});




}
/// @nodoc
class __$OAuthServerMetadataCopyWithImpl<$Res>
    implements _$OAuthServerMetadataCopyWith<$Res> {
  __$OAuthServerMetadataCopyWithImpl(this._self, this._then);

  final _OAuthServerMetadata _self;
  final $Res Function(_OAuthServerMetadata) _then;

/// Create a copy of OAuthServerMetadata
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? issuer = null,Object? authorizationEndpoint = null,Object? tokenEndpoint = null,Object? userinfoEndpoint = null,Object? jwksUri = null,Object? revocationEndpoint = null,Object? scopesSupported = null,Object? promptValuesSupported = null,Object? responseTypesSupported = null,Object? responseModesSupported = null,Object? grantTypesSupported = null,Object? codeChallengeMethodsSupported = null,Object? tokenEndpointAuthMethodsSupported = null,Object? revocationEndpointAuthMethodsSupported = null,Object? subjectTypesSupported = null,Object? idTokenSigningAlgValuesSupported = null,Object? claimsSupported = null,Object? requestParameterSupported = null,Object? requestUriParameterSupported = null,Object? claimsParameterSupported = null,Object? authorizationResponseIssParameterSupported = null,Object? clientIdMetadataDocumentSupported = null,}) {
  return _then(_OAuthServerMetadata(
issuer: null == issuer ? _self.issuer : issuer // ignore: cast_nullable_to_non_nullable
as String,authorizationEndpoint: null == authorizationEndpoint ? _self.authorizationEndpoint : authorizationEndpoint // ignore: cast_nullable_to_non_nullable
as String,tokenEndpoint: null == tokenEndpoint ? _self.tokenEndpoint : tokenEndpoint // ignore: cast_nullable_to_non_nullable
as String,userinfoEndpoint: null == userinfoEndpoint ? _self.userinfoEndpoint : userinfoEndpoint // ignore: cast_nullable_to_non_nullable
as String,jwksUri: null == jwksUri ? _self.jwksUri : jwksUri // ignore: cast_nullable_to_non_nullable
as String,revocationEndpoint: null == revocationEndpoint ? _self.revocationEndpoint : revocationEndpoint // ignore: cast_nullable_to_non_nullable
as String,scopesSupported: null == scopesSupported ? _self._scopesSupported : scopesSupported // ignore: cast_nullable_to_non_nullable
as List<String>,promptValuesSupported: null == promptValuesSupported ? _self._promptValuesSupported : promptValuesSupported // ignore: cast_nullable_to_non_nullable
as List<String>,responseTypesSupported: null == responseTypesSupported ? _self._responseTypesSupported : responseTypesSupported // ignore: cast_nullable_to_non_nullable
as List<String>,responseModesSupported: null == responseModesSupported ? _self._responseModesSupported : responseModesSupported // ignore: cast_nullable_to_non_nullable
as List<String>,grantTypesSupported: null == grantTypesSupported ? _self._grantTypesSupported : grantTypesSupported // ignore: cast_nullable_to_non_nullable
as List<String>,codeChallengeMethodsSupported: null == codeChallengeMethodsSupported ? _self._codeChallengeMethodsSupported : codeChallengeMethodsSupported // ignore: cast_nullable_to_non_nullable
as List<String>,tokenEndpointAuthMethodsSupported: null == tokenEndpointAuthMethodsSupported ? _self._tokenEndpointAuthMethodsSupported : tokenEndpointAuthMethodsSupported // ignore: cast_nullable_to_non_nullable
as List<String>,revocationEndpointAuthMethodsSupported: null == revocationEndpointAuthMethodsSupported ? _self._revocationEndpointAuthMethodsSupported : revocationEndpointAuthMethodsSupported // ignore: cast_nullable_to_non_nullable
as List<String>,subjectTypesSupported: null == subjectTypesSupported ? _self._subjectTypesSupported : subjectTypesSupported // ignore: cast_nullable_to_non_nullable
as List<String>,idTokenSigningAlgValuesSupported: null == idTokenSigningAlgValuesSupported ? _self._idTokenSigningAlgValuesSupported : idTokenSigningAlgValuesSupported // ignore: cast_nullable_to_non_nullable
as List<String>,claimsSupported: null == claimsSupported ? _self._claimsSupported : claimsSupported // ignore: cast_nullable_to_non_nullable
as List<String>,requestParameterSupported: null == requestParameterSupported ? _self.requestParameterSupported : requestParameterSupported // ignore: cast_nullable_to_non_nullable
as bool,requestUriParameterSupported: null == requestUriParameterSupported ? _self.requestUriParameterSupported : requestUriParameterSupported // ignore: cast_nullable_to_non_nullable
as bool,claimsParameterSupported: null == claimsParameterSupported ? _self.claimsParameterSupported : claimsParameterSupported // ignore: cast_nullable_to_non_nullable
as bool,authorizationResponseIssParameterSupported: null == authorizationResponseIssParameterSupported ? _self.authorizationResponseIssParameterSupported : authorizationResponseIssParameterSupported // ignore: cast_nullable_to_non_nullable
as bool,clientIdMetadataDocumentSupported: null == clientIdMetadataDocumentSupported ? _self.clientIdMetadataDocumentSupported : clientIdMetadataDocumentSupported // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
