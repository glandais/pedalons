import 'backend_client.dart';

/// Seeding for the internal messaging (ledger `MSG-2`): only a platform admin turns it on.
extension MessagingSeed on BackendClient {
  /// Turns messaging on for the team of id [teamId], as its « Offre » page does on the site.
  Future<void> turnMessagingOn(String teamId) => _setMessaging(teamId, true);

  /// Turns it off: the rides show their comments again.
  Future<void> turnMessagingOff(String teamId) => _setMessaging(teamId, false);

  Future<void> _setMessaging(String teamId, bool enabled) async => patch(
    await admin(),
    '/api/admin/teams/$teamId/attributes',
    {'messagingEnabled': enabled},
  );

  /// The discussion and the group channels of a ride, as [who] sees them.
  Future<Json> rideConversations(
    TestUser who,
    String teamSlug,
    String rideSlug,
  ) => get(who, '/api/teams/$teamSlug/rides/$rideSlug/conversations');

  /// Opens the channel of [groupId], as its captain or an organizer does; returns its id.
  Future<String> openGroupChannel(
    TestUser by,
    String teamSlug,
    String rideSlug,
    String groupId,
  ) async {
    final conversation = await post(
      by,
      '/api/teams/$teamSlug/rides/$rideSlug/conversations',
      {'groupId': groupId},
    );
    return conversation['id'] as String;
  }

  Future<Json> sendMessage(TestUser who, String conversationId, String text) =>
      post(who, '/api/conversations/$conversationId/messages', {
        'clientId': _clientId(),
        'text': text,
      });
}

/// An identifier shaped as a UUID, drawn from the clock: one per message is all it has to be.
String _clientId() {
  final micros = DateTime.now().microsecondsSinceEpoch.toRadixString(16);
  return '00000000-0000-4000-8000-${micros.substring(micros.length - 12)}';
}
