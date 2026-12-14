// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'register_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RegisterRequest _$RegisterRequestFromJson(Map<String, dynamic> json) =>
    _RegisterRequest(
      email: json['email'] as String,
      displayName: json['displayName'] as String,
      acceptTerms: json['acceptTerms'] as bool,
      returnTo: json['returnTo'] == null
          ? null
          : CentralReturnRequest.fromJson(
              json['returnTo'] as Map<String, dynamic>,
            ),
    );

Map<String, dynamic> _$RegisterRequestToJson(_RegisterRequest instance) =>
    <String, dynamic>{
      'email': instance.email,
      'displayName': instance.displayName,
      'acceptTerms': instance.acceptTerms,
      'returnTo': instance.returnTo?.toJson(),
    };
