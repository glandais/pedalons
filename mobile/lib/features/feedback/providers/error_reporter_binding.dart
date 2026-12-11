import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../../../core/logging/error_reporter.dart';
import '../../../core/logging/visitor_context.dart';
import '../../auth/domain/auth_state.dart';
import '../../auth/providers/auth_provider.dart';
import '../data/feedback_repository.dart';

/// Où en est la session, pour les rapports d'erreur.
enum ReporterSession {
  /// La session se restaure peut-être encore : la file attend, pour que ses
  /// erreurs partent au nom du membre s'il y en a un.
  unknown,

  /// Un membre est connecté : envoi complet, authentifié.
  member,

  /// Personne n'est connecté (docs/LEDGER_*.md ISSUE-11) : envoi réduit, sans
  /// jeton.
  visitor,
}

ReporterSession reporterSessionOf(AuthState s) => !s.isInitialized
    ? ReporterSession.unknown
    : s.isAuthenticated
    ? ReporterSession.member
    : ReporterSession.visitor;

/// Branche [ErrorReporter] sur la session, en trois états
/// ([ReporterSession]). L'envoi s'ouvre dès que l'auth est initialisée — ce
/// qui vide la file —, au nom du membre s'il y en a un, sans rien qui
/// identifie sinon.
///
/// La réduction se fait **à l'envoi**, pas à la capture : un rapport mis en
/// file pendant une session puis envoyé après la déconnexion part réduit ; un
/// rapport fait sans session puis envoyé après une connexion part au nom de
/// la personne qui vient de se connecter sur ce téléphone, comme le cookie le
/// ferait sur le site.
///
/// Comme `pushAuthorizationProvider`, il n'existe que si quelqu'un le tient :
/// `main.dart` l'écoute dès le démarrage.
final Provider<void> errorReporterBindingProvider = Provider<void>((Ref ref) {
  final ErrorReporter reporter = ref.watch(errorReporterProvider);
  ref.listen<ReporterSession>(authProvider.select(reporterSessionOf), (
    ReporterSession? previous,
    ReporterSession session,
  ) {
    switch (session) {
      case ReporterSession.unknown:
        reporter.detach();
      case ReporterSession.member:
        // Le dépôt se relit à chaque envoi : le client authentifié est
        // reconstruit à chaque changement d'identité.
        unawaited(
          reporter.attach(
            (ErrorReportRequest request) =>
                ref.read(feedbackRepositoryProvider).reportError(request),
          ),
        );
      case ReporterSession.visitor:
        unawaited(
          reporter.attach(
            (ErrorReportRequest request) => ref
                .read(feedbackRepositoryProvider)
                .reportError(visitorErrorReport(request), visitor: true),
          ),
        );
    }
  }, fireImmediately: true);
});
