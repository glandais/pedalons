import '../../../api/generated/export.dart';

/// Combien de personnes prévenir avant de supprimer ou de dépublier [ride]
/// (docs/LEDGER_*.md NOTIF-32) : les inscriptions des groupes d'une sortie
/// publiée qui n'est pas partie. Zéro pour toute autre sortie — la
/// confirmation reste alors la simple. « Pas partie » se lit sur `dateTime`,
/// comme au serveur avant de prévenir (`rideWithdrawn`), pas sur le premier
/// départ des groupes : la confirmation promettrait sinon une notification qui
/// ne part pas. Même règle que `peopleToWarn` au web.
int rideRegisteredToWarn(RideDto ride, {DateTime? now}) {
  if (ride.status != Status.published.json || ride.deleted) return 0;
  final DateTime? start = DateTime.tryParse(ride.dateTime);
  if (start == null || !start.isAfter(now ?? DateTime.now())) return 0;
  return ride.groups.isEmpty
      ? ride.groupSummaries.fold(0, (int n, g) => n + g.countParticipants)
      : ride.groups.fold(0, (int n, g) => n + g.countParticipants);
}
