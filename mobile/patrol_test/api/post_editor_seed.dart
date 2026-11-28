import 'backend_client.dart';

/// Reads for the post editor tests (ledger `MOB-157`): the post the app created, found by its
/// unique name.
extension PostEditorSeed on BackendClient {
  /// The slug of the post named [name] in [teamSlug] with [status] — a draft, as the editor
  /// creates it unless told otherwise. `null` while the API doesn't list it.
  Future<String?> postSlugNamed(
    TestUser who,
    String teamSlug,
    String name, {
    String status = 'DRAFT',
  }) async {
    final list = await get(
      who,
      '/api/teams/$teamSlug/publications',
      query: {'search': name, 'status': status, 'type': 'POST', 'size': 20},
    );
    for (final p in (list['publications'] as List).cast<Json>()) {
      if (p['name'] == name) return p['slug'] as String;
    }
    return null;
  }
}
