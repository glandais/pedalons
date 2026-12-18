import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Le lien profond ouvert hors session, qui attend la connexion.
///
/// Un lien (QR code d'un appareil, lien partagé, notification) ouvert sans
/// session passe par la page de connexion ; sans cette mémoire, la connexion
/// ramène à l'accueil et le lien est perdu — l'appareil n'est jamais associé.
/// Le gestionnaire de liens de `main.dart` le dépose ici, la connexion le
/// reprend ([take]) et la déconnexion l'efface : il ne survit jamais à la
/// session qui l'a consommé.
///
/// Un simple conteneur, sans notification : personne n'a à se reconstruire
/// quand il change, et il reste inscriptible depuis n'importe quel rappel.
class PendingSignInLink {
  /// L'adresse en attente, query string comprise (`/garmin?code=…`).
  String? location;

  /// Rend l'adresse en attente et l'oublie : elle ne sert qu'une fois.
  String? take() {
    final taken = location;
    location = null;
    return taken;
  }

  void clear() => location = null;

  Future<void>? _resuming;

  /// La reprise du lien par la connexion (`resumeAfterSignIn`), le temps que
  /// l'équipe du lien soit sondée et sa pile posée.
  Future<void> resuming(Future<void> Function() resume) {
    final Future<void> running = resume();
    _resuming = running;
    return running.whenComplete(() {
      if (identical(_resuming, running)) _resuming = null;
    });
  }

  /// Se termine quand plus aucun lien n'attend ni ne s'ouvre, [frame] attendue
  /// entre deux regards (docs/LEDGER_*.md MOB-270) : un écran posé à la main
  /// avant serait dépilé par `openWithHierarchy`. [maxFrames] images au plus si
  /// personne ne reprend le lien (la page qui suit une activation attend un
  /// geste) : rester derrière serait pire que passer devant.
  Future<void> whenSettled(
    Future<void> Function() frame, {
    int maxFrames = 120,
  }) async {
    for (int i = 0; i < maxFrames; i++) {
      final Future<void>? running = _resuming;
      if (running != null) {
        try {
          await running;
        } catch (_) {
          // L'échec du lien est celui de sa reprise, pas de ce qui attend.
        }
      } else if (location == null) {
        return;
      }
      await frame();
    }
  }
}

final pendingSignInLinkProvider = Provider<PendingSignInLink>(
  (ref) => PendingSignInLink(),
);
