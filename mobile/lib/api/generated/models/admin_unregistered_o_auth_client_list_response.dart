// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'admin_unregistered_o_auth_client_dto.dart';

part 'admin_unregistered_o_auth_client_list_response.freezed.dart';
part 'admin_unregistered_o_auth_client_list_response.g.dart';

/// Paginated admin list of the OAuth applications in no table
@Freezed()
abstract class AdminUnregisteredOAuthClientListResponse
    with _$AdminUnregisteredOAuthClientListResponse {
  const factory AdminUnregisteredOAuthClientListResponse({
    /// Most recently used first
    required List<AdminUnregisteredOAuthClientDto> items,

    /// Total number of applications
    required int total,

    /// Current page number
    required int page,

    /// Page size
    required int size,
  }) = _AdminUnregisteredOAuthClientListResponse;

  factory AdminUnregisteredOAuthClientListResponse.fromJson(
    Map<String, Object?> json,
  ) => _$AdminUnregisteredOAuthClientListResponseFromJson(json);
}
