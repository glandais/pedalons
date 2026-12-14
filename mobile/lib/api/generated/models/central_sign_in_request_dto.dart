// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'central_sign_in_request_dto.freezed.dart';
part 'central_sign_in_request_dto.g.dart';

/// What the main site's sign-in screen shows for a team site's request
@Freezed()
abstract class CentralSignInRequestDto with _$CentralSignInRequestDto {
  const factory CentralSignInRequestDto({
    /// The team site's name, as the platform registered it
    required String siteName,

    /// The team site's host, where the browser goes back
    required String siteHost,

    /// Where « Annuler » sends the browser: the team site, signed out
    required String cancelUri,
  }) = _CentralSignInRequestDto;

  factory CentralSignInRequestDto.fromJson(Map<String, Object?> json) =>
      _$CentralSignInRequestDtoFromJson(json);
}
