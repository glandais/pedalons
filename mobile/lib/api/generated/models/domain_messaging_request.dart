// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'domain_messaging_request.freezed.dart';
part 'domain_messaging_request.g.dart';

/// Suspend or resume messaging on a site
@Freezed()
abstract class DomainMessagingRequest with _$DomainMessagingRequest {
  const factory DomainMessagingRequest({
    /// Whether every conversation of the site is closed
    required bool suspended,
  }) = _DomainMessagingRequest;

  factory DomainMessagingRequest.fromJson(Map<String, Object?> json) =>
      _$DomainMessagingRequestFromJson(json);
}
