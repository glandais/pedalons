// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'central_sign_in_request_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_CentralSignInRequestDto _$CentralSignInRequestDtoFromJson(
  Map<String, dynamic> json,
) => _CentralSignInRequestDto(
  siteName: json['siteName'] as String,
  siteHost: json['siteHost'] as String,
  cancelUri: json['cancelUri'] as String,
);

Map<String, dynamic> _$CentralSignInRequestDtoToJson(
  _CentralSignInRequestDto instance,
) => <String, dynamic>{
  'siteName': instance.siteName,
  'siteHost': instance.siteHost,
  'cancelUri': instance.cancelUri,
};
