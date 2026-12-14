// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'oidc_user_info_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_OidcUserInfoResponse _$OidcUserInfoResponseFromJson(
  Map<String, dynamic> json,
) => _OidcUserInfoResponse(
  sub: json['sub'] as String,
  name: json['name'] as String?,
  email: json['email'] as String?,
  emailVerified: json['email_verified'] as bool?,
  picture: json['picture'] as String?,
  locale: json['locale'] as String?,
  zoneinfo: json['zoneinfo'] as String?,
);

Map<String, dynamic> _$OidcUserInfoResponseToJson(
  _OidcUserInfoResponse instance,
) => <String, dynamic>{
  'sub': instance.sub,
  'name': instance.name,
  'email': instance.email,
  'email_verified': instance.emailVerified,
  'picture': instance.picture,
  'locale': instance.locale,
  'zoneinfo': instance.zoneinfo,
};
