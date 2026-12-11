import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../../../api/pedalons_api_client.dart';

final Provider<FeedbackRepository> feedbackRepositoryProvider =
    Provider<FeedbackRepository>(
      (Ref ref) => FeedbackRepository(
        ref.watch(feedbackClientProvider),
        visitorClient: ref.watch(visitorFeedbackClientProvider),
      ),
    );

/// Les deux envois de l'API de retours : le signalement écrit par la
/// personne, le rapport d'erreur envoyé sans elle.
///
/// [visitor] : sans session (docs/LEDGER_*.md ISSUE-11). La requête doit
/// alors être déjà réduite (`visitor_context.dart`) ; elle part sans jeton.
class FeedbackRepository {
  FeedbackRepository(this._client, {FeedbackClient? visitorClient})
    : _visitorClient = visitorClient ?? _client;

  final FeedbackClient _client;
  final FeedbackClient _visitorClient;

  Future<void> send(FeedbackRequest request, {bool visitor = false}) =>
      (visitor ? _visitorClient : _client).sendFeedback(body: request);

  Future<void> reportError(
    ErrorReportRequest request, {
    bool visitor = false,
  }) => (visitor ? _visitorClient : _client).reportClientError(body: request);
}
