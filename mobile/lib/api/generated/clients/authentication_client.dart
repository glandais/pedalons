// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:dio/dio.dart' hide Headers;
import 'package:retrofit/retrofit.dart';
import 'package:retrofit/error_logger.dart';

import '../models/activate_account_request.dart';
import '../models/auth_response.dart';
import '../models/central_continuation_dto.dart';
import '../models/central_sign_in_authorize_request.dart';
import '../models/central_sign_in_redirect_dto.dart';
import '../models/central_sign_in_request_dto.dart';
import '../models/email_change_request.dart';
import '../models/email_link_preview_response.dart';
import '../models/forgot_password_request.dart';
import '../models/login_request.dart';
import '../models/message_response.dart';
import '../models/otp_request.dart';
import '../models/register_request.dart';
import '../models/reset_password_request.dart';
import '../models/verify_otp_request.dart';
import '../models/verify_token_request.dart';

part 'authentication_client.g.dart';

@RestApi()
abstract class AuthenticationClient {
  factory AuthenticationClient(Dio dio, {String? baseUrl}) =
      _AuthenticationClient;

  /// Read a team site's sign-in request.
  ///
  /// Called by the main site's sign-in screen with the parameters /api/auth/central/start put on it: which team site asks, and where « Annuler » goes. Anonymous: the screen shows it before anyone signs in. Refused on a team's own domain (SIGN_IN_ON_MAIN_SITE).
  @GET('/api/auth/central/authorize')
  Future<CentralSignInRequestDto> centralSignInRequest({
    @Query('client_id') String? clientId,
    @Query('code_challenge') String? codeChallenge,
    @Query('code_challenge_method') String? codeChallengeMethod,
    @Query('state') String? state,
  });

  /// Sign a team site in as the current member.
  ///
  /// The member confirmed on the main site: mints a two-minute, single-use code for the team site's callback and answers where to send the browser. Only the member's own session of the site may call it, never an application's or a device's token. Refused on a team's own domain (SIGN_IN_ON_MAIN_SITE).
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/auth/central/authorize')
  Future<CentralSignInRedirectDto> authorizeCentralSignIn({
    @Body() required CentralSignInAuthorizeRequest body,
  });

  /// Finish signing in on a team's own domain.
  ///
  /// Where the main site sends the browser back with a code. Exchanges it here, inside the server, against the cookie /api/auth/central/start set in this browser, then opens a session of this site and sends the browser back to the page it came from. A navigation, never an API call. Any failure sends the browser to the sign-in page with signin_error.
  @GET('/api/auth/central/callback')
  Future<void> completeCentralSignIn({
    @Query('code') String? code,
    @Query('error') String? error,
    @Query('iss') String? iss,
    @Query('state') String? state,
    @Header('X-Forwarded-For') String? xForwardedFor,
    @Header('X-Real-IP') String? xRealIp,
  });

  /// Where to start again on the team site a dead e-mailed link came from.
  ///
  /// Called by the page of an e-mailed link (activation, password reset) that no longer works — expired, already used or invalid — with the link's site parameter: the team site's name and the URL of its /api/auth/central/start, at the site's root, in the given mode (register or forgot). 404 when the link named no site or the site is no longer usable. Anonymous. Refused on a team's own domain (SIGN_IN_ON_MAIN_SITE).
  @GET('/api/auth/central/restart')
  Future<CentralContinuationDto> restartOnTeamSite({
    @Query('mode') String? mode,
    @Query('site') String? site,
  });

  /// Start signing in on a team's own domain.
  ///
  /// On a team's own domain (an alias): sets a short cookie binding this browser to the sign-in, and sends it to the main site's sign-in screen, which hands a code back to /api/auth/central/callback. A navigation, never an API call. On the main site: sends the browser to its sign-in page.
  @GET('/api/auth/central/start')
  Future<void> startCentralSignIn({
    @Query('mode') String? mode,
    @Query('next') String? next,
  });

  /// Confirm a new address.
  ///
  /// Apply an address change from its link. Opens no session: a signed-in client refreshes its user.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/auth/confirm-email-change')
  Future<void> confirmEmailChange({
    @Body() required VerifyTokenRequest body,
  });

  /// Request email change.
  ///
  /// Change the signed-in user's email address. Sends a verification link to the new address; the change applies once that link is followed. An address another account uses gets the same answer, and an email telling its holder so.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/auth/email/change-request')
  Future<MessageResponse> requestEmailChange({
    @Body() required EmailChangeRequest body,
  });

  /// Request password reset.
  ///
  /// Send a 6-digit code to the user's email to reset their password.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/auth/forgot-password')
  Future<MessageResponse> forgotPassword({
    @Body() required ForgotPasswordRequest body,
  });

  /// Login with password.
  ///
  /// Authenticate using email and password.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/auth/login')
  Future<AuthResponse> loginWithPassword({
    @Body() required LoginRequest body,
    @Header('X-Forwarded-For') String? xForwardedFor,
    @Header('X-Real-IP') String? xRealIp,
  });

  /// Logout.
  ///
  /// Logout and invalidate the refresh token.
  @POST('/api/auth/logout')
  Future<void> logout({
    @Header('X-Refresh-Token') String? xRefreshToken,
  });

  /// Logout all sessions.
  ///
  /// Logout from all devices by invalidating all refresh tokens.
  @POST('/api/auth/logout-all')
  Future<void> logoutAll();

  /// Request OTP.
  ///
  /// Send a 6-digit OTP code to the user's email for passwordless login.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/auth/otp')
  Future<MessageResponse> requestOtp({
    @Body() required OtpRequest body,
  });

  /// Verify OTP.
  ///
  /// Verify OTP code and authenticate.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/auth/otp/verify')
  Future<AuthResponse> verifyOtp({
    @Body() required VerifyOtpRequest body,
    @Header('X-Forwarded-For') String? xForwardedFor,
    @Header('X-Real-IP') String? xRealIp,
  });

  /// Refresh access token.
  ///
  /// Get a new access token from the refresh token (cookie on the web, X-Refresh-Token header on mobile). The refresh token is rotated: the new one comes back in the cookie, or in refreshToken for the header flow, and the one presented is then only honoured for a short grace, without rotating again (refreshToken absent). Presented after that grace, it is rotated again from itself: the successor it had (lost by the client) is dropped, and it is refused once the new one is presented.
  @POST('/api/auth/refresh')
  Future<AuthResponse> refresh({
    @Header('X-Forwarded-For') String? xForwardedFor,
    @Header('X-Real-IP') String? xRealIp,
    @Header('X-Refresh-Token') String? xRefreshToken,
  });

  /// Register new user.
  ///
  /// Register a new user. A verification email will be sent; an address that already has an account gets the same answer, and an email telling its holder so.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/auth/register')
  Future<MessageResponse> register({
    @Body() required RegisterRequest body,
  });

  /// Reset password.
  ///
  /// Verify the reset token and set a new password.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/auth/reset-password')
  Future<AuthResponse> resetPassword({
    @Body() required ResetPasswordRequest body,
    @Header('X-Forwarded-For') String? xForwardedFor,
    @Header('X-Real-IP') String? xRealIp,
  });

  /// Activate an account.
  ///
  /// Complete a sign-up from its verification link: the password is chosen here, then the new account is signed in.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/auth/verify-email')
  Future<AuthResponse> activateAccount({
    @Body() required ActivateAccountRequest body,
    @Header('X-Forwarded-For') String? xForwardedFor,
    @Header('X-Real-IP') String? xRealIp,
  });

  /// Read a verification link.
  ///
  /// The address a sign-up or address-change link verifies, and what following it does. Does not spend the link: the page shows the address before anything happens.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/auth/verify-email/preview')
  Future<EmailLinkPreviewResponse> previewEmailLink({
    @Body() required VerifyTokenRequest body,
  });
}
