// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'map_style_labels_dto.freezed.dart';
part 'map_style_labels_dto.g.dart';

/// Style documents of a basemap with labels in one language
@Freezed()
abstract class MapStyleLabelsDto with _$MapStyleLabelsDto {
  const factory MapStyleLabelsDto({
    /// ISO 639-1 language code of the labels, lowercase, e.g. 'fr'
    required String language,

    /// Style document to load instead of the basemap's 'url' for a client in this language.
    required String url,

    /// Style document to load instead of the basemap's 'darkVariant' for a client in this language. Null when the basemap has no dark counterpart.
    String? darkVariant,
  }) = _MapStyleLabelsDto;

  factory MapStyleLabelsDto.fromJson(Map<String, Object?> json) =>
      _$MapStyleLabelsDtoFromJson(json);
}
