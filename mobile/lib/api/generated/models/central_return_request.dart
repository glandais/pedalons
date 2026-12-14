// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'central_return_request.freezed.dart';
part 'central_return_request.g.dart';

/// A team site to go back to once the e-mailed link is followed
@Freezed()
abstract class CentralReturnRequest with _$CentralReturnRequest {
  const factory CentralReturnRequest({
    /// alias:<id>, the client_id of the sign-in request
    required String clientId,

    /// A path on that site
    String? next,
  }) = _CentralReturnRequest;

  factory CentralReturnRequest.fromJson(Map<String, Object?> json) =>
      _$CentralReturnRequestFromJson(json);
}
