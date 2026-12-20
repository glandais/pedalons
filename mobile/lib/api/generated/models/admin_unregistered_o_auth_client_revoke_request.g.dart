// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'admin_unregistered_o_auth_client_revoke_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_AdminUnregisteredOAuthClientRevokeRequest
_$AdminUnregisteredOAuthClientRevokeRequestFromJson(
  Map<String, dynamic> json,
) => _AdminUnregisteredOAuthClientRevokeRequest(
  domainId: json['domainId'] as String,
  clientId: json['clientId'] as String,
);

Map<String, dynamic> _$AdminUnregisteredOAuthClientRevokeRequestToJson(
  _AdminUnregisteredOAuthClientRevokeRequest instance,
) => <String, dynamic>{
  'domainId': instance.domainId,
  'clientId': instance.clientId,
};
