// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:dio/dio.dart' hide Headers;
import 'package:retrofit/retrofit.dart';
import 'package:retrofit/error_logger.dart';

import '../models/change_event_dto.dart';

part 'changes_client.g.dart';

@RestApi()
abstract class ChangesClient {
  factory ChangesClient(Dio dio, {String? baseUrl}) = _ChangesClient;

  /// Stream change signals.
  ///
  /// Server-sent events. `event: change` carries a ChangeEventDto (a signal: read the object again, nothing else travels); `event: resync` (data `{}`) says signals may have been lost and everything computed must be read again; `event: message` (since 23.8.0, member sessions only) carries a MessageEventDto, `{conversationId, rev}`: a conversation the person reads changed, or, without rev, they read it on another device. A `: ping` comment is sent every 25 s. Team signals go to the team's members and platform administrators, a GPX preview's to its owner. The stream ends when the access token expires: reconnect with a fresh one. Event ids grow per backend and are not resumable.
  @GET('/api/me/changes')
  Future<ChangeEventDto> stream();
}
