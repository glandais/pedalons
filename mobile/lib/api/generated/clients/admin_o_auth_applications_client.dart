// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:dio/dio.dart' hide Headers;
import 'package:retrofit/retrofit.dart';
import 'package:retrofit/error_logger.dart';

import '../models/admin_o_auth_client_list_response.dart';

part 'admin_o_auth_applications_client.g.dart';

@RestApi()
abstract class AdminOAuthApplicationsClient {
  factory AdminOAuthApplicationsClient(Dio dio, {String? baseUrl}) =
      _AdminOAuthApplicationsClient;

  /// List the declared OAuth applications.
  ///
  /// Every domain or one, newest first, with their owner.
  ///
  /// [domainId] - Filter by domain ID.
  ///
  /// [page] - Page number (0-indexed).
  ///
  /// [search] - Search by name, client_id or owner e-mail.
  ///
  /// [size] - Page size (100 at most).
  @GET('/api/admin/oauth-clients')
  Future<AdminOAuthClientListResponse> listAdminOAuthClients({
    @Query('page') int? page = 0,
    @Query('size') int? size = 20,
    @Query('domainId') String? domainId,
    @Query('search') String? search,
  });

  /// Delete a declared OAuth application.
  ///
  /// Ends every access it opened and deletes its codes, at once. The owner is not told.
  ///
  /// [oauthClientId] - Application ID (TSID), not its client_id.
  @DELETE('/api/admin/oauth-clients/{oauthClientId}')
  Future<void> deleteAdminOAuthClient({
    @Path('oauthClientId') required String oauthClientId,
  });
}
