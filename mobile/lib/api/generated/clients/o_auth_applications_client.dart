// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:dio/dio.dart' hide Headers;
import 'package:retrofit/retrofit.dart';
import 'package:retrofit/error_logger.dart';

import '../models/authorized_application_dto.dart';
import '../models/o_auth_client_dto.dart';
import '../models/o_auth_client_list_response.dart';
import '../models/o_auth_client_request.dart';

part 'o_auth_applications_client.g.dart';

@RestApi()
abstract class OAuthApplicationsClient {
  factory OAuthApplicationsClient(Dio dio, {String? baseUrl}) =
      _OAuthApplicationsClient;

  /// Withdraw an application's access, by client_id in the query.
  ///
  /// As revokeMyAuthorizedApplication, for a client_id that does not fit in a path: the URL of an application described by a metadata document.
  ///
  /// [clientId] - The application's public client_id.
  @DELETE('/api/users/me/authorized-applications')
  Future<void> revokeMyAuthorizedApplicationByClientId({
    @Query('clientId') required String clientId,
  });

  /// List the applications I authorized.
  ///
  /// One line per application the user gave a consent or holds a live access to, most recently used first, with what they accepted. Never who owns the application.
  @GET('/api/users/me/authorized-applications')
  Future<List<AuthorizedApplicationDto>> listMyAuthorizedApplications();

  /// Withdraw an application's access.
  ///
  /// Forgets the user's consent, ends every access of theirs to this application and deletes the codes still pending, at once. The application must ask again.
  ///
  /// [clientId] - The application's public client_id.
  @DELETE('/api/users/me/authorized-applications/{clientId}')
  Future<void> revokeMyAuthorizedApplication({
    @Path('clientId') required String clientId,
  });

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
