// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'o_auth_server_metadata.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_OAuthServerMetadata _$OAuthServerMetadataFromJson(
  Map<String, dynamic> json,
) => _OAuthServerMetadata(
  issuer: json['issuer'] as String,
  authorizationEndpoint: json['authorization_endpoint'] as String,
  tokenEndpoint: json['token_endpoint'] as String,
  userinfoEndpoint: json['userinfo_endpoint'] as String,
  jwksUri: json['jwks_uri'] as String,
  revocationEndpoint: json['revocation_endpoint'] as String,
  scopesSupported: (json['scopes_supported'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  promptValuesSupported: (json['prompt_values_supported'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  responseTypesSupported: (json['response_types_supported'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  responseModesSupported: (json['response_modes_supported'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  grantTypesSupported: (json['grant_types_supported'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  codeChallengeMethodsSupported:
      (json['code_challenge_methods_supported'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
  tokenEndpointAuthMethodsSupported:
      (json['token_endpoint_auth_methods_supported'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
  revocationEndpointAuthMethodsSupported:
      (json['revocation_endpoint_auth_methods_supported'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
  subjectTypesSupported: (json['subject_types_supported'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  idTokenSigningAlgValuesSupported:
      (json['id_token_signing_alg_values_supported'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
  claimsSupported: (json['claims_supported'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  requestParameterSupported: json['request_parameter_supported'] as bool,
  requestUriParameterSupported: json['request_uri_parameter_supported'] as bool,
  claimsParameterSupported: json['claims_parameter_supported'] as bool,
  authorizationResponseIssParameterSupported:
      json['authorization_response_iss_parameter_supported'] as bool,
  clientIdMetadataDocumentSupported:
      json['client_id_metadata_document_supported'] as bool,
);

Map<String, dynamic> _$OAuthServerMetadataToJson(
  _OAuthServerMetadata instance,
) => <String, dynamic>{
  'issuer': instance.issuer,
  'authorization_endpoint': instance.authorizationEndpoint,
  'token_endpoint': instance.tokenEndpoint,
  'userinfo_endpoint': instance.userinfoEndpoint,
  'jwks_uri': instance.jwksUri,
  'revocation_endpoint': instance.revocationEndpoint,
  'scopes_supported': instance.scopesSupported,
  'prompt_values_supported': instance.promptValuesSupported,
  'response_types_supported': instance.responseTypesSupported,
  'response_modes_supported': instance.responseModesSupported,
  'grant_types_supported': instance.grantTypesSupported,
  'code_challenge_methods_supported': instance.codeChallengeMethodsSupported,
  'token_endpoint_auth_methods_supported':
      instance.tokenEndpointAuthMethodsSupported,
  'revocation_endpoint_auth_methods_supported':
      instance.revocationEndpointAuthMethodsSupported,
  'subject_types_supported': instance.subjectTypesSupported,
  'id_token_signing_alg_values_supported':
      instance.idTokenSigningAlgValuesSupported,
  'claims_supported': instance.claimsSupported,
  'request_parameter_supported': instance.requestParameterSupported,
  'request_uri_parameter_supported': instance.requestUriParameterSupported,
  'claims_parameter_supported': instance.claimsParameterSupported,
  'authorization_response_iss_parameter_supported':
      instance.authorizationResponseIssParameterSupported,
  'client_id_metadata_document_supported':
      instance.clientIdMetadataDocumentSupported,
};
