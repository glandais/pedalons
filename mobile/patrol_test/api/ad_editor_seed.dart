import 'backend_client.dart';

/// Reads for the ad editor tests (ledger `MOB-159`): the ad the app created, found by its unique
/// name, and the form view that carries its exact position.
extension AdEditorSeed on BackendClient {
  /// The slug of the ad named [name] in [teamSlug], as [who] lists it — an author lists their own
  /// drafts. `null` while the API doesn't list it.
  Future<String?> adSlugNamed(
    TestUser who,
    String teamSlug,
    String name,
  ) async {
    final list = await get(
      who,
      '/api/teams/$teamSlug/classifieds',
      query: {'search': name, 'size': 20},
    );
    for (final ad in (list['ads'] as List).cast<Json>()) {
      if (ad['name'] == name) return ad['slug'] as String;
    }
    return null;
  }

  /// The ad as [who] reads it, or `null` when the API answers 404 (deleted, for anyone but the
  /// team's administrators).
  Future<Json?> adOrNull(TestUser who, String teamSlug, String adSlug) =>
      getOrNull(who, '/api/teams/$teamSlug/classifieds/$adSlug');

  /// `GET …/edit`, what the editor loads: the exact position for the author, the blurred one for
  /// anyone else who may edit.
  Future<Json> adEdit(TestUser who, String teamSlug, String adSlug) =>
      get(who, '/api/teams/$teamSlug/classifieds/$adSlug/edit');
}
