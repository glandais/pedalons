import '../../../api/generated/export.dart';

/// Combien de personnes prévenir avant de supprimer ou de dépublier [ride]
/// (docs/LEDGER_*.md NOTIF-32) : les inscriptions des groupes d'une sortie
/// publiée qui ne sont pas encore partis — celles que le serveur prévient
/// (`rideWithdrawn`, API-343). Zéro pour toute autre sortie — la confirmation
/// reste alors la simple. Même règle que `peopleToWarn` au web.
int rideRegisteredToWarn(RideDto ride, {DateTime? now}) {
  if (ride.status != Status.published.json || ride.deleted) return 0;
  final DateTime at = now ?? DateTime.now();
  bool ahead(String startAt) =>
      DateTime.tryParse(startAt)?.isAfter(at) ?? false;
  return ride.groups.isEmpty
      ? ride.groupSummaries
            .where((g) => ahead(g.startAt))
            .fold(0, (int n, g) => n + g.countParticipants)
      : ride.groups
            .where((g) => ahead(g.startAt))
            .fold(0, (int n, g) => n + g.countParticipants);
}
