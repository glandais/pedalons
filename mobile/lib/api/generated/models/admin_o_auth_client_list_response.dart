// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'admin_o_auth_client_dto.dart';

part 'admin_o_auth_client_list_response.freezed.dart';
part 'admin_o_auth_client_list_response.g.dart';

/// Paginated admin list of declared OAuth applications
@Freezed()
abstract class AdminOAuthClientListResponse
    with _$AdminOAuthClientListResponse {
  const factory AdminOAuthClientListResponse({
    /// Newest first
    required List<AdminOAuthClientDto> items,

    /// Total number of applications
    required int total,

    /// Current page number
    required int page,

    /// Page size
    required int size,
  }) = _AdminOAuthClientListResponse;

  factory AdminOAuthClientListResponse.fromJson(Map<String, Object?> json) =>
      _$AdminOAuthClientListResponseFromJson(json);
}
