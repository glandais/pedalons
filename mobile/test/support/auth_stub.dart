import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/auth/data/auth_repository.dart';
import 'package:pedalons/features/auth/data/secure_storage.dart';
import 'package:pedalons/features/auth/domain/auth_state.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';

class _NoAuth implements AuthRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _NoStorage implements SecureTokenStorage {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Un état d'auth figé, que le test fait évoluer par [set].
class StubAuthNotifier extends AuthNotifier {
  StubAuthNotifier(Ref ref, AuthState initial)
    : super(_NoAuth(), _NoStorage(), ref) {
    state = initial;
  }

  void set(AuthState next) => state = next;
}

const UserDto stubMember = UserDto(
  plannerQuota: PlannerQuotaDto(used: 0, resetsOn: '2026-12-01'),
  id: 'u1',
  email: 'moi@example.org',
  displayName: 'Membre 1',
  contactableByMembers: true,
  emailVerified: true,
);

/// Auth initialisée, un membre connecté.
const AuthState memberSignedIn = AuthState(
  isInitialized: true,
  accessToken: 'token',
  user: stubMember,
);

/// Auth initialisée, personne de connecté.
const AuthState nobodySignedIn = AuthState(isInitialized: true);
