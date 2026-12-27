import 'dart:async';
import 'dart:developer';

import 'package:flutter/widgets.dart' show AppLifecycleListener;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';

import '../../../api/generated/export.dart';
import '../../../config/paths.dart';
import '../../auth/domain/auth_state.dart';
import '../../auth/providers/auth_provider.dart';
import '../../messaging/providers/messaging_signals.dart';
import '../../messaging/providers/thread_provider.dart';
import '../../teams/providers/team_join_requests_provider.dart';
import '../../teams/providers/team_providers.dart';
import '../data/notifications_repository.dart';
import '../data/push_device_repository.dart';
import '../domain/push_message.dart';
import '../services/push_gateway.dart';
import 'notifications_provider.dart';

/// La passerelle vers la plateforme. Surchargée en test, où Firebase n'existe
/// pas et où aucune de ses méthodes ne doit être appelée.
final pushGatewayProvider = Provider<PushGateway>(
  (Ref ref) => FirebasePushGateway(),
);

/// La route qu'un push demande d'ouvrir, déposée ici par [PushController].
///
/// Elle ne navigue pas elle-même : `main.dart` la reprend et la fait passer
/// par le **même** chemin qu'un lien web (attendre l'initialisation de la
/// session, attendre que le routeur ait sa première route, reconstruire les
/// ancêtres). Un `go` direct depuis un message reçu avant que l'app ne soit
/// navigable ouvrirait une page sans retour possible.
final pendingPushRouteProvider = StateProvider<String?>((Ref ref) => null);

/// Le jeton actuellement enregistré auprès du serveur, ou `null`.
///
/// Il existe comme provider *à part* pour que la déconnexion puisse le lire
/// sans instancier [PushController] : celui-ci écoute `authProvider`, et le
/// créer depuis une méthode de `AuthNotifier` ferait tourner l'écoute en rond.
/// La désinscription doit partir **avant** l'effacement de la session — c'est
/// un appel authentifié.
final registeredPushTokenProvider = StateProvider<String?>((Ref ref) => null);

/// L'inscription en route vers le serveur, ou `null`. `done` se termine
/// toujours sans erreur, que l'inscription ait réussi ou non.
///
/// La déconnexion l'attend : partie avant elle, une inscription qui
/// arriverait après la désinscription laisserait l'appareil inscrit.
final pendingPushRegistrationProvider =
    StateProvider<({String token, Future<void> done})?>((Ref ref) => null);

/// Le nombre de déconnexions en cours. Tant qu'il en reste une, aucun jeton ne
/// part au serveur : la session est encore ouverte et le jeton déjà oublié, un
/// retour au premier plan réinscrirait l'appareil pour le compte qui s'en va
/// (docs/LEDGER_*.md MOB-296).
///
/// À part, comme [registeredPushTokenProvider] et pour la même raison.
final pushSignOutsProvider = StateProvider<int>((Ref ref) => 0);

/// L'état du push sur cet appareil : ce que l'écran a besoin de savoir pour
/// décider s'il propose quelque chose.
final pushAuthorizationProvider =
    StateNotifierProvider<PushController, PushAuthorization>((Ref ref) {
      final PushController controller = PushController(ref);
      ref.listen<bool>(
        authProvider.select((AuthState s) => s.isAuthenticated),
        (bool? previous, bool next) => controller.onAuthChanged(next),
        fireImmediately: true,
      );
      // Un autre compte sans déconnexion (nouvelle connexion demandée par une
      // application, docs/LEDGER_*.md API-275) : l'appareil change de compte.
      ref.listen<String?>(authProvider.select((AuthState s) => s.user?.id), (
        String? previous,
        String? next,
      ) {
        if (previous != null && next != null && previous != next) {
          unawaited(controller.onAccountChanged());
        }
      });
      ref.listen<int>(pushSignOutsProvider, (int? previous, int next) {
        if (next == 0) unawaited(controller.onSignOutEnded());
      });
      return controller;
    });

/// Le cycle de vie du push côté appareil.
///
/// Trois responsabilités, et pas une de plus : tenir l'autorisation à jour,
/// tenir le jeton enregistré, et traduire un message reçu en effet dans l'app
/// (pastille rafraîchie, notification marquée lue, route déposée).
class PushController extends StateNotifier<PushAuthorization> {
  PushController(this._ref) : super(PushAuthorization.unsupported);

  final Ref _ref;

  final List<StreamSubscription<Object>> _subscriptions =
      <StreamSubscription<Object>>[];
  bool _wired = false;

  /// Le retour au premier plan : le seul moment où l'app peut apprendre que
  /// l'autorisation a changé dans les réglages du téléphone (docs/LEDGER_*.md
  /// MOB-296).
  AppLifecycleListener? _resumeListener;

  bool _authenticated = false;

  /// Change à chaque déconnexion : ce qui a commencé dans une session ne
  /// compte pas pour la suivante.
  int _session = 0;

  /// Demandes faites au système, et celle qui attend sa réponse.
  int _requests = 0;
  bool _requesting = false;

  PushGateway get _gateway => _ref.read(pushGatewayProvider);

  String? get _registeredToken => _ref.read(registeredPushTokenProvider);

  set _registeredToken(String? token) =>
      _ref.read(registeredPushTokenProvider.notifier).state = token;

  bool get _signingOut => _ref.read(pushSignOutsProvider) > 0;

  /// La déconnexion est finie. Session fermée, il n'y a rien à faire ; restée
  /// ouverte (`logoutAll` refusé), l'appareil déjà désinscrit se réinscrit.
  Future<void> onSignOutEnded() => _refreshAuthorization();

  Future<void> onAuthChanged(bool isAuthenticated) async {
    _authenticated = isAuthenticated;
    if (!isAuthenticated) {
      _session++;
      _ref.read(pendingPushRegistrationProvider.notifier).state = null;
      // Le jeton n'est pas supprimé de l'appareil : il identifie
      // l'installation, pas la personne, et le prochain compte connecté ici le
      // réutilisera. C'est le serveur qui l'a déplacé ou oublié.
      _registeredToken = null;
      return;
    }
    await _start();
  }

  /// Le jeton inscrit l'était pour le compte précédent : il repart pour le
  /// nouveau, et le serveur le déplace.
  Future<void> onAccountChanged() async {
    _session++;
    _ref.read(pendingPushRegistrationProvider.notifier).state = null;
    _registeredToken = null;
    await _refreshAuthorization();
  }

  Future<void> _start() async {
    await _gateway.ensureInitialized();
    if (!mounted) return;
    // Pas avant : lire l'autorisation sans Firebase initialisé lève.
    _resumeListener ??= AppLifecycleListener(
      onResume: () => unawaited(_refreshAuthorization()),
    );
    final PushAuthorization authorization = await _gateway.authorization();
    if (!mounted) return;
    state = authorization;
    if (authorization == PushAuthorization.unsupported) return;

    _wire();
    if (authorization == PushAuthorization.granted) await _registerToken();

    // Une app tuée puis réveillée par un tap : le message n'arrive pas par le
    // flux, il attend ici.
    final PushMessage? initial = await _gateway.initialMessage();
    if (initial != null) _handleTap(initial);
  }

  /// Relit l'autorisation **sans rien demander au système**, au retour au
  /// premier plan : réactivées dans les réglages du téléphone, les
  /// notifications arrivent sans relancer l'app (docs/LEDGER_*.md MOB-296).
  /// Accordée, elle réessaie aussi un enregistrement du jeton qui aurait raté.
  Future<void> _refreshAuthorization() async {
    // Fermer la boîte de dialogue ramène aussi l'app au premier plan : la
    // demande en cours écrit l'état elle-même.
    if (!_authenticated || _requesting || _signingOut) return;
    final int session = _session;
    final int requests = _requests;
    try {
      final PushAuthorization authorization = await _gateway.authorization();
      if (!mounted || session != _session || requests != _requests) return;
      state = authorization;
      if (authorization != PushAuthorization.granted) return;
      _wire();
      await _registerToken();
    } catch (error) {
      // Personne n'a rien demandé à cet instant : l'état connu reste.
      log('Could not re-read push authorization: $error', name: 'push');
    }
  }

  /// Demande l'autorisation au système, et enregistre le jeton si elle est
  /// accordée. Appelée depuis l'écran des notifications, jamais au lancement :
  /// la boîte de dialogue ne s'affiche qu'une fois dans la vie de
  /// l'installation, et un membre qui n'a pas encore vu ce que l'app notifie
  /// n'a aucune raison de dire oui.
  Future<PushAuthorization> requestAuthorization() async {
    _requests++;
    _requesting = true;
    final PushAuthorization authorization;
    try {
      authorization = await _gateway.requestAuthorization();
    } finally {
      _requesting = false;
    }
    if (!mounted) return authorization;
    state = authorization;
    if (authorization == PushAuthorization.granted) {
      _wire();
      await _registerToken();
    }
    return authorization;
  }

  void _wire() {
    if (_wired) return;
    _wired = true;
    _subscriptions.add(_gateway.tokenRefreshes().listen(_onTokenRefreshed));
    _subscriptions.add(_gateway.foregroundMessages().listen(_handleForeground));
    _subscriptions.add(_gateway.taps().listen(_handleTap));
  }

  Future<void> _registerToken() async {
    final int session = _session;
    final String? token = await _gateway.token();
    if (!mounted || !_authenticated || session != _session) return;
    // Relu après l'attente : la déconnexion a pu commencer entre-temps. D'ici
    // à l'envoi, plus aucune attente.
    if (_signingOut) return;
    if (token == null || token == _registeredToken) return;
    // Le même jeton ne part pas deux fois en parallèle ; un autre, si.
    if (token == _ref.read(pendingPushRegistrationProvider)?.token) return;
    final Completer<void> done = Completer<void>();
    final ({String token, Future<void> done}) pending = (
      token: token,
      done: done.future,
    );
    _ref.read(pendingPushRegistrationProvider.notifier).state = pending;
    try {
      await _ref.read(pushDeviceRepositoryProvider).register(token);
      if (mounted && session == _session) _registeredToken = token;
    } catch (error) {
      // Sans effet visible : le membre n'a rien demandé à cet instant, et le
      // prochain retour au premier plan réessaiera. Une erreur affichée ici
      // parlerait d'un jeton dont personne n'a connaissance.
      log('Push device registration failed: $error', name: 'push');
    } finally {
      if (mounted && _ref.read(pendingPushRegistrationProvider) == pending) {
        _ref.read(pendingPushRegistrationProvider.notifier).state = null;
      }
      done.complete();
    }
  }

  /// FCM annonce l'installation à chaque lancement, même à qui n'a jamais
  /// autorisé les notifications : sans autorisation, rien ne part au serveur.
  void _onTokenRefreshed(String token) {
    if (state != PushAuthorization.granted) return;
    // La déconnexion a besoin du jeton inscrit ; si la session survit, sa fin
    // lira le nouveau.
    if (_signingOut) return;
    if (token == _registeredToken) return;
    _registeredToken = null;
    unawaited(_registerToken());
  }

  /// Un message reçu **app ouverte** : la bannière (Android ne l'affiche pas
  /// tout seul) et la pastille, qui doit bouger même si le membre ne touche à
  /// rien.
  void _handleForeground(PushMessage message) {
    if (message.conversationId case final String conversation) {
      signalMessages(_ref);
      // Sous les yeux, le message s'affiche déjà : pas de bannière en plus.
      if (_ref.read(threadProvider(conversation).exists)) return;
      unawaited(_gateway.showForeground(message));
      return;
    }
    unawaited(_gateway.showForeground(message));
    _invalidateTeamOf(message);
    unawaited(_ref.read(unreadNotificationCountProvider.notifier).refresh());
    _ref.invalidate(notificationsProvider);
  }

  /// Un message **tapé** : on marque lu puis on ouvre. L'ordre compte — la
  /// page s'ouvre par-dessus, et une pastille qui ne bouge qu'au retour donne
  /// l'impression que le geste n'a rien fait.
  void _handleTap(PushMessage message) {
    final String? id = message.notificationId;
    if (id != null) unawaited(_markRead(id));

    // Une invitation ouvre la liste des équipes : sa carte d'invitations
    // doit être relue, l'onglet l'a peut-être chargée avant l'invitation.
    if (message.data['subjectType'] == NotificationSubjectType.team.toJson()) {
      _ref.invalidate(myInvitationsProvider);
    }
    _invalidateTeamOf(message);

    if (message.conversationId case final String conversation) {
      _ref.read(pendingPushRouteProvider.notifier).state = Paths.conversation(
        conversation,
      );
      return;
    }
    final String? path = message.path;
    if (path != null) _ref.read(pendingPushRouteProvider.notifier).state = path;
  }

  /// Un message sur une équipe — invitation, demande d'adhésion ou sa réponse
  /// (ledger `API-341`) — périme ce qui en a été lu : la fiche, « Mes
  /// équipes » et les demandes en attente. Par familles entières : le push ne
  /// dit pas lequel des trois c'est.
  void _invalidateTeamOf(PushMessage message) {
    if (message.data['subjectType'] != NotificationSubjectType.team.toJson()) {
      return;
    }
    _ref.invalidate(teamDetailProvider);
    _ref.invalidate(myTeamsProvider);
    _ref.invalidate(teamJoinRequestsProvider);
  }

  Future<void> _markRead(String id) async {
    try {
      await _ref.read(notificationsRepositoryProvider).markRead(id);
      await _ref.read(unreadNotificationCountProvider.notifier).refresh();
      _ref.invalidate(notificationsProvider);
    } catch (error) {
      log('Could not mark notification $id read: $error', name: 'push');
    }
  }

  @override
  void dispose() {
    _resumeListener?.dispose();
    for (final StreamSubscription<Object> subscription in _subscriptions) {
      unawaited(subscription.cancel());
    }
    super.dispose();
  }
}
