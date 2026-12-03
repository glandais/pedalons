import '../../../api/generated/export.dart';
import '../providers/ride_detail_provider.dart' show RideTiming;

/// Un groupe attend-il encore son parcours ? Le site calcule la même règle
/// (ledger `WEB-253`, plan feuille de sortie §4.6) : une sortie **publiée**, à
/// venir, non annulée, d'une équipe qui a les parcours (`ride.team.enableRoutes`,
/// porté par la sortie elle-même : un lecteur par lien d'une équipe privée ne
/// peut pas charger l'équipe, ledger `WEB-276`), et dont ce groupe n'a pas de
/// `routeSlug`. Le serveur n'envoie pas d'indicateur : c'est un calcul de
/// chaque client.
///
/// Un brouillon n'affiche rien — la personne qui le prépare sait ce qui
/// manque ; une sortie terminée ou annulée n'en attend plus.
bool groupRoutePending(RideDto ride, RideGroupDto group) =>
    ride.team.enableRoutes &&
    ride.status == 'PUBLISHED' &&
    !ride.isPast &&
    !ride.isCancelled &&
    group.routeSlug == null;
