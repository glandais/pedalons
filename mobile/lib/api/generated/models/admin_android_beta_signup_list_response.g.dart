// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'admin_android_beta_signup_list_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_AdminAndroidBetaSignupListResponse
_$AdminAndroidBetaSignupListResponseFromJson(Map<String, dynamic> json) =>
    _AdminAndroidBetaSignupListResponse(
      items: (json['items'] as List<dynamic>)
          .map(
            (e) =>
                AdminAndroidBetaSignupDto.fromJson(e as Map<String, dynamic>),
          )
          .toList(),
      total: (json['total'] as num).toInt(),
      page: (json['page'] as num).toInt(),
      size: (json['size'] as num).toInt(),
    );

Map<String, dynamic> _$AdminAndroidBetaSignupListResponseToJson(
  _AdminAndroidBetaSignupListResponse instance,
) => <String, dynamic>{
  'items': instance.items.map((e) => e.toJson()).toList(),
  'total': instance.total,
  'page': instance.page,
  'size': instance.size,
};
