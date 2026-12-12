// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'json_web_key_dto.freezed.dart';
part 'json_web_key_dto.g.dart';

/// A public signing key (RFC 7517)
@Freezed()
abstract class JsonWebKeyDto with _$JsonWebKeyDto {
  const factory JsonWebKeyDto({
    /// Key type, always RSA
    required String kty,

    /// Use, always sig
    required String use,

    /// Algorithm, always RS256
    required String alg,

    /// Key id: the RFC 7638 thumbprint, the kid of the tokens it signed
    required String kid,

    /// RSA modulus, base64url
    required String n,

    /// RSA public exponent, base64url
    required String e,
  }) = _JsonWebKeyDto;

  factory JsonWebKeyDto.fromJson(Map<String, Object?> json) =>
      _$JsonWebKeyDtoFromJson(json);
}
