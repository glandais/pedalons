// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'central_sign_in_redirect_dto.freezed.dart';
part 'central_sign_in_redirect_dto.g.dart';

/// Where to send the browser: the team site's callback, with a code
@Freezed()
abstract class CentralSignInRedirectDto with _$CentralSignInRedirectDto {
  const factory CentralSignInRedirectDto({
    required String redirectUri,
  }) = _CentralSignInRedirectDto;

  factory CentralSignInRedirectDto.fromJson(Map<String, Object?> json) =>
      _$CentralSignInRedirectDtoFromJson(json);
}
