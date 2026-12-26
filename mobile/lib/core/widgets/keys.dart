import 'package:flutter/widgets.dart';

/// Le bandeau d'un rafraîchissement raté (`RefreshFailureBanner`).
class RefreshFailureKeys {
  final banner = const ValueKey<String>('refreshFailure_banner');
  final retryButton = const ValueKey<String>('refreshFailure_retryButton');
}
