// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'main_site_dto.freezed.dart';
part 'main_site_dto.g.dart';

/// The main site, from a team's own domain (docs/LEDGER_*.md API-269)
@Freezed()
abstract class MainSiteDto with _$MainSiteDto {
  const factory MainSiteDto({
    /// The main site's name
    required String name,

    /// Its origin, without a final slash
    required String url,
  }) = _MainSiteDto;

  factory MainSiteDto.fromJson(Map<String, Object?> json) =>
      _$MainSiteDtoFromJson(json);
}
