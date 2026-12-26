import '../../../api/generated/export.dart';

/// Borne de « Personnes présentes », imposée par `RideStoryRequest` au contrat.
const int kRideStoryTurnoutMaxLength = 120;

/// Borne du texte, imposée par `RideStoryRequest` au contrat.
const int kRideStoryTextMaxLength = 2000;

/// Ce qui a été écrit après la sortie se demande-t-il ? La règle de
/// `readsStories` au site (ledger `API-347`) : qui peut lire les noms, sortie
/// publiée, au moins un groupe parti. Le serveur refuse tout le reste.
bool readsStories(RideDto ride, DateTime now) =>
    (ride.permissions.canSeeParticipants ?? false) &&
    ride.status == 'PUBLISHED' &&
    ride.groups.any(
      (RideGroupDto g) => DateTime.tryParse(g.startAt)?.isBefore(now) ?? false,
    );
