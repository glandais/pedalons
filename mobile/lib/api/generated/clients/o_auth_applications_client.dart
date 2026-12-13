// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:dio/dio.dart' hide Headers;
import 'package:retrofit/retrofit.dart';
import 'package:retrofit/error_logger.dart';

import '../models/o_auth_client_dto.dart';
import '../models/o_auth_client_list_response.dart';
import '../models/o_auth_client_request.dart';

part 'o_auth_applications_client.g.dart';

@RestApi()
abstract class OAuthApplicationsClient {
  factory OAuthApplicationsClient(Dio dio, {String? baseUrl}) =
      _OAuthApplicationsClient;

  /// List the applications I declared.
  ///
  /// Newest first, with the limits that apply and the OpenID Connect discovery address of this site.
  @GET('/api/users/me/oauth-clients')
  Future<OAuthClientListResponse> listMyOAuthClients();

  /// Declare an application.
  ///
  /// Generates its client_id. Ten applications per account at most, one to five return addresses each (https, http://127.0.0.1 or http://[::1], or a private scheme named after a reversed domain), compared exactly at authorization.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/users/me/oauth-clients')
  Future<OAuthClientDto> createMyOAuthClient({
    @Body() required OAuthClientRequest body,
  });

  /// Change an application's name or return addresses.
  ///
  /// The client_id never changes. Accesses already given stay; a code waiting for a removed address fails at the exchange.
  ///
  /// [oauthClientId] - Application ID (TSID), not its client_id.
  ///
  /// [body] - Name not received - field will be skipped.
  @PUT('/api/users/me/oauth-clients/{oauthClientId}')
  Future<OAuthClientDto> updateMyOAuthClient({
    @Path('oauthClientId') required String oauthClientId,
    @Body() required OAuthClientRequest body,
  });

  /// Delete an application.
  ///
  /// Ends every access it opened and deletes the codes it issued, at once. Its client_id is never reused.
  ///
  /// [oauthClientId] - Application ID (TSID), not its client_id.
  @DELETE('/api/users/me/oauth-clients/{oauthClientId}')
  Future<void> deleteMyOAuthClient({
    @Path('oauthClientId') required String oauthClientId,
  });
}
