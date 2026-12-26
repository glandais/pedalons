import 'dart:async';
import 'dart:developer';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';

import '../../../api/generated/export.dart';
import '../../../api/pedalons_api_client.dart';
import '../../../core/utils/api_error_handler.dart';
import '../../notifications/data/push_device_repository.dart';
import '../../notifications/providers/push_provider.dart';
import '../../routes/data/tile_token_repository.dart';
import '../data/auth_repository.dart';
import '../data/passkey_management_repository.dart';
import '../data/secure_storage.dart';
import '../domain/auth_state.dart';
import '../domain/refresh_refusal.dart';
import 'pending_sign_in_link.dart';

/// Provider for auth state
final authProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  return AuthNotifier(
    ref.watch(authRepositoryProvider),
    ref.watch(secureStorageProvider),
    ref,
  );
});

/// Auth state notifier
/// Mirrors frontend/src/store/authStore.ts
class AuthNotifier extends StateNotifier<AuthState> {
  final AuthRepository _repository;
  final SecureTokenStorage _storage;
  final Ref _ref;

  AuthNotifier(this._repository, this._storage, this._ref)
    : super(const AuthState());

  /// Get the current access token
  String? get accessToken => state.accessToken;

  /// Sync token to the holder for interceptor use
  void _syncTokenToHolder(String? token) {
    _ref.read(accessTokenHolderProvider.notifier).state = token;
  }

  /// Drop every user-scoped cached response so a change of identity never serves
  /// the previous user's content (e.g. an organizer's drafts still cached after
  /// logging back in as a regular member).
  ///
  /// Data providers are keyed only by their content params (page, type, slug…),
  /// not by the current user, and are not autoDispose — so their cache survives
  /// a logout. Every authenticated data provider ultimately `watch`es
  /// [apiClientProvider], so invalidating it cascades a refetch through the whole
  /// authenticated tree in one shot, without having to enumerate each provider.
  ///
  /// Invariant: nothing [authProvider] watches may depend on [apiClientProvider],
  /// or this invalidation tears down the notifier itself and resets
  /// `isInitialized` — leaving the app spinning forever on the loading screen.
  /// `test/auth_provider_test.dart` guards it.
  void _resetUserScopedData() {
    // Le jeton de tuile d'abord, et **explicitement** : invalider le client
    // suffirait aujourd'hui (le dépôt en dépend, donc il serait recréé), mais
    // un jeton apatride ne se révoque pas côté serveur — la seule chose qu'on
    // maîtrise est de ne plus s'en servir, et ça ne doit pas dépendre d'un
    // effet de bord du graphe de providers.
    _ref.read(tileTokenRepositoryProvider).clear();
    _ref.invalidate(apiClientProvider);
  }

  /// Initialize auth state by attempting to refresh from stored token
  Future<void> initialize() async {
    if (state.isInitialized || state.isInitializing) return;

    state = state.copyWith(isInitializing: true, error: null);

    try {
      final refreshToken = await _storage.getRefreshToken();
      if (refreshToken != null) {
        final response = await _repository.refreshToken(refreshToken);
        await _handleAuthSuccess(response);
      }
    } catch (e) {
      // Only clear stored token if the server explicitly rejected it.
      // On network errors, keep the token so we can retry next launch.
      if (isRefreshRefused(e)) {
        await _storage.deleteRefreshToken();
      }
      _syncTokenToHolder(null);
    } finally {
      state = state.copyWith(isInitialized: true, isInitializing: false);
    }
  }

  /// Handle successful authentication
  ///
  /// [newSession] : une connexion, et non un rafraîchissement. Celle qui était
  /// enregistrée est alors fermée côté serveur : plus rien ne pourrait s'en
  /// servir, et elle vivrait encore 30 jours (docs/LEDGER_*.md API-275). Jamais
  /// après un rafraîchissement : l'ancien jeton désigne la **même** session.
  Future<void> _handleAuthSuccess(
    AuthResponse response, {
    bool newSession = false,
  }) async {
    String? replaced;
    // Save refresh token if provided
    if (response.refreshToken != null) {
      if (newSession) replaced = await _storage.getRefreshToken();
      await _storage.saveRefreshToken(response.refreshToken!);
    }

    // Sync token to holder for interceptor
    _syncTokenToHolder(response.accessToken);

    if (replaced != null && replaced != response.refreshToken) {
      unawaited(_endReplacedSession(replaced));
    }

    // Fetch full user profile (includes connectedServices, etc.)
    UserDto? user = response.user;
    if (response.accessToken != null) {
      try {
        user = await _ref.read(usersClientProvider).getMe();
      } on DioException catch (e) {
        log(
          '[AuthNotifier] getMe failed after auth: ${e.message}',
          name: 'AuthNotifier',
        );
        // Intentional fallback to JWT user on network/server error
      } catch (e) {
        log(
          '[AuthNotifier] Unexpected error in getMe: $e',
          name: 'AuthNotifier',
        );
      }
    }

    // Check if user has passkeys
    bool hasPasskeys = false;
    if (response.accessToken != null) {
      try {
        // Le jeton vient d'être posé dans le porte-jeton (plus haut) : le
        // client authentifié le porte, comme `getMe`.
        final passkeys = await _ref
            .read(passkeyManagementRepositoryProvider)
            .listPasskeys();
        hasPasskeys = passkeys.isNotEmpty;
      } on DioException catch (e) {
        log(
          '[AuthNotifier] listPasskeys failed after auth: ${e.message}',
          name: 'AuthNotifier',
        );
        // Non-fatal: user can still log in without passkey info
      } catch (e) {
        log(
          '[AuthNotifier] Unexpected error in listPasskeys: $e',
          name: 'AuthNotifier',
        );
      }
    }

    state = state.copyWith(
      user: user,
      accessToken: response.accessToken,
      hasPasskeys: hasPasskeys,
      isLoading: false,
      error: null,
    );

    // Identity changed: drop any content cached for a previous user.
    _resetUserScopedData();
  }

  Future<void> _endReplacedSession(String refreshToken) async {
    try {
      await _repository.logout(refreshToken);
    } catch (e) {
      // Sans suite : la session expire d'elle-même.
      log(
        '[AuthNotifier] closing the replaced session failed: $e',
        name: 'AuthNotifier',
      );
    }
  }

  /// Register a new user
  Future<MessageResponse> register({
    required String email,
    required String displayName,
    required bool acceptTerms,
  }) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final response = await _repository.register(
        RegisterRequest(
          email: email,
          displayName: displayName,
          acceptTerms: acceptTerms,
        ),
      );
      state = state.copyWith(isLoading: false);
      return response;
    } catch (e) {
      state = state.copyWith(isLoading: false, error: getErrorMessage(e));
      rethrow;
    }
  }

  /// Login with email and password
  Future<void> loginWithPassword(String email, String password) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final response = await _repository.loginWithPassword(email, password);
      await _handleAuthSuccess(response, newSession: true);
    } catch (e) {
      state = state.copyWith(isLoading: false, error: getErrorMessage(e));
      rethrow;
    }
  }

  /// Request password reset OTP
  Future<MessageResponse> requestPasswordReset(String email) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final response = await _repository.forgotPassword(email);
      state = state.copyWith(isLoading: false);
      return response;
    } catch (e) {
      state = state.copyWith(isLoading: false, error: getErrorMessage(e));
      rethrow;
    }
  }

  /// Reset password with token from email link
  ///
  /// Rend le `continueTo` de la réponse : le site d'équipe où la demande avait
  /// commencé (docs/LEDGER_*.md API-269), à proposer à la page
  /// (docs/LEDGER_*.md MOB-251). Rien dans [AuthState] : un seul écran le lit.
  Future<CentralContinuationDto?> resetPassword(
    String token,
    String newPassword,
  ) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final response = await _repository.resetPassword(token, newPassword);
      await _handleAuthSuccess(response);
      return response.continueTo;
    } catch (e) {
      state = state.copyWith(isLoading: false, error: getErrorMessage(e));
      rethrow;
    }
  }

  /// Active le compte d'un lien d'inscription avec le mot de passe choisi sur
  /// la page du lien, puis ouvre sa session. Le lien seul n'ouvre rien : il
  /// connectait son lecteur au compte, quel qu'il soit (docs/LEDGER_*.md SEC-9,
  /// audit M5), avec le mot de passe tapé à l'inscription (SEC-24, audit L4).
  ///
  /// Rend le `continueTo` de la réponse, comme [resetPassword].
  Future<CentralContinuationDto?> activateAccount(
    String token,
    String password,
  ) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final response = await _repository.activateAccount(token, password);
      await _handleAuthSuccess(response);
      return response.continueTo;
    } catch (e) {
      state = state.copyWith(isLoading: false, error: getErrorMessage(e));
      rethrow;
    }
  }

  /// Applique un changement d'adresse. Sans session : si l'app est connectée,
  /// elle relit seulement le profil.
  Future<void> confirmEmailChange(String token) async {
    await _repository.confirmEmailChange(token);
    if (state.isAuthenticated) {
      try {
        final user = await _ref.read(usersClientProvider).getMe();
        state = state.copyWith(user: user);
      } on DioException catch (e) {
        log(
          '[AuthNotifier] getMe failed after email change: ${e.message}',
          name: 'AuthNotifier',
        );
      }
    }
  }

  /// Authenticate with passkey
  Future<void> authenticateWithPasskey(Map<String, dynamic> credential) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final response = await _repository.authenticateWithPasskey(credential);
      await _handleAuthSuccess(response, newSession: true);
    } catch (e) {
      state = state.copyWith(isLoading: false, error: getErrorMessage(e));
      rethrow;
    }
  }

  /// Set access token (called by the auth interceptor after a refresh)
  void setAccessToken(String token) {
    state = state.copyWith(accessToken: token);
    _syncTokenToHolder(token);
  }

  /// Set user (called by auth interceptor on refresh)
  void setUser(UserDto user) {
    state = state.copyWith(user: user);
  }

  /// Update hasPasskeys flag
  void setHasPasskeys(bool value) {
    state = state.copyWith(hasPasskeys: value);
  }

  /// Dit au serveur de ne plus pousser sur cet appareil.
  ///
  /// Avant tout le reste : l'endpoint est authentifié, et une déconnexion qui
  /// efface d'abord le jeton de session laisserait l'installation inscrite —
  /// donc les notifications de l'ancien compte continueraient d'arriver sur un
  /// téléphone qui ne lui appartient plus.
  Future<void> _unregisterPushDevice() async {
    // Une inscription déjà partie doit être arrivée : la désinscription la
    // doublerait, et l'appareil resterait inscrit. Ratée côté app, elle a pu
    // aboutir côté serveur : son jeton est désinscrit quand même.
    final pending = _ref.read(pendingPushRegistrationProvider);
    await pending?.done;
    final String? token =
        _ref.read(registeredPushTokenProvider) ?? pending?.token;
    if (token == null) return;
    try {
      await _ref.read(pushDeviceRepositoryProvider).unregister(token);
    } catch (_) {
      // Le serveur oubliera le jeton de lui-même à la première livraison
      // refusée par FCM ; échouer ici ne doit pas empêcher de se déconnecter.
    } finally {
      _ref.read(registeredPushTokenProvider.notifier).state = null;
    }
  }

  /// Déroule une déconnexion sans qu'aucun jeton push ne parte entre la
  /// désinscription de l'appareil et la fermeture de la session : revenir dans
  /// l'app pendant l'attente du réseau le réinscrivait (docs/LEDGER_*.md
  /// MOB-296). Levé dans tous les cas, échec compris : la session restée
  /// ouverte réinscrit alors l'appareil.
  Future<void> _signOut(Future<void> Function() closeSession) async {
    final signOuts = _ref.read(pushSignOutsProvider.notifier);
    signOuts.state++;
    try {
      await _unregisterPushDevice();
      await closeSession();
    } finally {
      signOuts.state--;
    }
  }

  /// Logout
  Future<void> logout() => _signOut(() async {
    try {
      final refreshToken = await _storage.getRefreshToken();
      await _repository.logout(refreshToken);
    } catch (_) {
      // Ignore logout errors
    } finally {
      await _clearLocalSession();
    }
  });

  /// Déconnecte toutes les sessions du membre, celle-ci comprise.
  ///
  /// `POST /api/auth/logout-all` exige le jeton d'accès : il passe donc par le
  /// client **authentifié**, dont l'intercepteur pose le `Bearer` et le
  /// rafraîchit sur un 401. Il passait par le client de base, partait sans
  /// jeton et recevait un 401 — que cette méthode avalait avant de ne
  /// déconnecter que ce téléphone (`docs/LEDGER_*.md MOB-32`).
  ///
  /// **Lève si le serveur refuse**, et la session locale reste alors ouverte :
  /// annoncer « tous les appareils sont déconnectés » quand les autres ne le
  /// sont pas serait pire qu'une erreur.
  Future<void> logoutAll() => _signOut(() async {
    await _ref.read(apiClientProvider).authentication.logoutAll();
    await _clearLocalSession();
  });

  /// Oublie la session sur ce téléphone, quoi qu'en dise le serveur.
  Future<void> _clearLocalSession() async {
    await _storage.deleteRefreshToken();
    _syncTokenToHolder(null);
    state = const AuthState(isInitialized: true);
    // Drop the logged-out user's cached content before anyone logs back in.
    _resetUserScopedData();
    // Un lien resté en attente ne se rejoue pas pour le membre suivant.
    _ref.read(pendingSignInLinkProvider).clear();
  }

  /// Session perdue côté serveur (rafraîchissement refusé, appelé par
  /// l'intercepteur d'auth) : même fermeture locale qu'une déconnexion, sans
  /// appel au serveur (docs/LEDGER_*.md MOB-247).
  Future<void> endSession() => _clearLocalSession();

  /// Clear error
  void clearError() {
    state = state.copyWith(error: null);
  }
}

/// Relit la personne connectée (`/api/users/me`) dans [authProvider] : ses
/// connexions GPS (`UserDto.connectedServices`) et son quota personnel des
/// outils GPX (`UserDto.plannerQuota`) n'ont pas d'autre source, et rien ne
/// les pousse. Sans jeton, ne fait rien. Une erreur est propagée : l'appelant
/// qui peut garder l'ancienne valeur l'avale (`.catchError((_) {})`) — le
/// serveur reste l'autorité, et refuse un enregistrement de trop.
Future<void> refreshCurrentUser(WidgetRef ref) async {
  if (ref.read(accessTokenHolderProvider) == null) return;
  // Le client authentifié : un jeton expiré y est rafraîchi, pas refusé.
  final UserDto user = await ref.read(usersClientProvider).getMe();
  ref.read(authProvider.notifier).setUser(user);
}
