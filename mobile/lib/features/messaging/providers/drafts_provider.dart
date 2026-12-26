import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../auth/domain/auth_state.dart';
import '../../auth/providers/auth_provider.dart';

/// Ce qui est commencé et pas envoyé, par conversation : retrouvé en y
/// revenant. En mémoire seulement, et oublié quand la personne change.
final Provider<Map<String, String>> messageDraftsProvider =
    Provider<Map<String, String>>((Ref ref) {
      ref.watch(authProvider.select((AuthState s) => s.user?.id));
      return <String, String>{};
    });
