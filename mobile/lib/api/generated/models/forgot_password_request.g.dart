// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'forgot_password_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ForgotPasswordRequest _$ForgotPasswordRequestFromJson(
  Map<String, dynamic> json,
) => _ForgotPasswordRequest(
  email: json['email'] as String,
  returnTo: json['returnTo'] == null
      ? null
      : CentralReturnRequest.fromJson(json['returnTo'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ForgotPasswordRequestToJson(
  _ForgotPasswordRequest instance,
) => <String, dynamic>{
  'email': instance.email,
  'returnTo': instance.returnTo?.toJson(),
};
