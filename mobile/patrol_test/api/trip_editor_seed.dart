import 'backend_client.dart';

/// Reads for the trip editor tests (ledger `MOB-163`): the trip the app created, found by its
/// unique name, and its state after the organizer's gestures.
extension TripEditorSeed on BackendClient {
  /// The slug of the trip named [name] in [teamSlug] with [status] — a draft, as the editor
  /// creates it unless told otherwise. `null` while the API doesn't list it.
  Future<String?> tripSlugNamed(
    TestUser who,
    String teamSlug,
    String name, {
    String status = 'DRAFT',
  }) async {
    final list = await get(
      who,
      '/api/teams/$teamSlug/publications',
      query: {'search': name, 'status': status, 'type': 'TRIP', 'size': 20},
    );
    for (final p in (list['publications'] as List).cast<Json>()) {
      if (p['name'] == name) return p['slug'] as String;
    }
    return null;
  }

  /// The trip as [who] reads it, or `null` when the API answers 404 (a deleted trip may be either
  /// gone or flagged `deleted`, depending on who reads it).
  Future<Json?> tripOrNull(TestUser who, String teamSlug, String tripSlug) =>
      getOrNull(who, '/api/teams/$teamSlug/trips/$tripSlug');
}

/// The trip's stages as the API returned them, in the trip's order.
List<Json> stagesOf(Json trip) {
  final stages = (trip['stages'] as List).cast<Json>().toList()
    ..sort((a, b) {
      final byIndex = (a['stageIndex'] as int).compareTo(
        b['stageIndex'] as int,
      );
      return byIndex != 0
          ? byIndex
          : (a['sortOrder'] as int).compareTo(b['sortOrder'] as int);
    });
  return stages;
}
