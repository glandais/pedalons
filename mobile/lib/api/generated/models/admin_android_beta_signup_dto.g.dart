// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'admin_android_beta_signup_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_AdminAndroidBetaSignupDto _$AdminAndroidBetaSignupDtoFromJson(
  Map<String, dynamic> json,
) => _AdminAndroidBetaSignupDto(
  id: json['id'] as String,
  userId: json['userId'] as String,
  displayName: json['displayName'] as String,
  email: json['email'] as String,
  domainName: json['domainName'] as String,
  createdAt: json['createdAt'] as String,
  groupAddedAt: json['groupAddedAt'] as String?,
  linkDueAt: json['linkDueAt'] as String?,
  linkSentAt: json['linkSentAt'] as String?,
);

Map<String, dynamic> _$AdminAndroidBetaSignupDtoToJson(
  _AdminAndroidBetaSignupDto instance,
) => <String, dynamic>{
  'id': instance.id,
  'userId': instance.userId,
  'displayName': instance.displayName,
  'email': instance.email,
  'domainName': instance.domainName,
  'createdAt': instance.createdAt,
  'groupAddedAt': instance.groupAddedAt,
  'linkDueAt': instance.linkDueAt,
  'linkSentAt': instance.linkSentAt,
};
