// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'o_auth_reauthentication_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_OAuthReauthenticationResponse _$OAuthReauthenticationResponseFromJson(
  Map<String, dynamic> json,
) => _OAuthReauthenticationResponse(
  ticket: json['ticket'] as String,
  expiresIn: (json['expiresIn'] as num).toInt(),
);

Map<String, dynamic> _$OAuthReauthenticationResponseToJson(
  _OAuthReauthenticationResponse instance,
) => <String, dynamic>{
  'ticket': instance.ticket,
  'expiresIn': instance.expiresIn,
};
