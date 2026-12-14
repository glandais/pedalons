// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'central_sign_in_authorize_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_CentralSignInAuthorizeRequest _$CentralSignInAuthorizeRequestFromJson(
  Map<String, dynamic> json,
) => _CentralSignInAuthorizeRequest(
  clientId: json['clientId'] as String,
  state: json['state'] as String,
  codeChallenge: json['codeChallenge'] as String,
  codeChallengeMethod: json['codeChallengeMethod'] as String,
);

Map<String, dynamic> _$CentralSignInAuthorizeRequestToJson(
  _CentralSignInAuthorizeRequest instance,
) => <String, dynamic>{
  'clientId': instance.clientId,
  'state': instance.state,
  'codeChallenge': instance.codeChallenge,
  'codeChallengeMethod': instance.codeChallengeMethod,
};
