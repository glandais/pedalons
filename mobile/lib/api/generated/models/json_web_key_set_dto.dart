// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'json_web_key_dto.dart';

part 'json_web_key_set_dto.freezed.dart';
part 'json_web_key_set_dto.g.dart';

/// JSON Web Key Set: the public keys that verify the tokens
@Freezed()
abstract class JsonWebKeySetDto with _$JsonWebKeySetDto {
  const factory JsonWebKeySetDto({
    /// The public keys: the current one, then those still accepted
    required List<JsonWebKeyDto> keys,
  }) = _JsonWebKeySetDto;

  factory JsonWebKeySetDto.fromJson(Map<String, Object?> json) =>
      _$JsonWebKeySetDtoFromJson(json);
}
