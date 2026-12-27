import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/utils/invalidate.dart';
import '../../calendar/providers/calendar_month_provider.dart';
import '../../feed/providers/publication_feed_provider.dart';
import '../../home/providers/next_ride_provider.dart';
import '../../home/providers/week_events_provider.dart';
import '../../messaging/providers/conversation_providers.dart';
import '../../teams/providers/team_dashboard_provider.dart';
import 'ride_detail_provider.dart';
import 'ride_stories_provider.dart';
import 'ride_template_providers.dart';
import 'ride_weather_provider.dart';

/// **Le** point où l'app dit « un organisateur vient de changer une sortie »
/// — créée, réécrite, publiée, annulée, supprimée ou restaurée (ledger
/// `MOB-80`). Le pendant de `notifyParticipationChanged` pour l'écriture.
///
/// Une sortie paraît dans le fil de l'équipe, son tableau de bord, l'accueil
/// et le calendrier, chacun dans son cache : tous sont invalidés ici, et le
/// détail de la sortie aussi quand [rideKey] le nomme. Invalider un provider
/// que personne n'écoute ne coûte rien.
///
/// Les modèles de sortie aussi : une sortie créée depuis un modèle
/// (`templateId`) en fait avancer le `nextNumber`, que la liste des modèles et
/// leur éditeur affichent (ledger `MOB-78`).
///
/// Les fils paginés repartent du début : contrairement à une inscription, la
/// liste elle-même change (une sortie y entre, en sort, change de date).
void notifyRideChanged(WidgetRef ref, {RideKey? rideKey}) =>
    invalidateRideChanged(ref.invalidate, rideKey: rideKey);

/// [notifyRideChanged] pour qui n'a pas de `WidgetRef` : le canal de
/// changements (`MOB-210`) l'appelle avec l'`invalidate` d'une `Ref`.
void invalidateRideChanged(Invalidate invalidate, {RideKey? rideKey}) {
  if (rideKey != null) {
    invalidate(rideDetailProvider(rideKey));
    invalidate(rideWeatherProvider(rideKey));
    // Qui peut écrire suit le capitaine, le statut et l'heure des groupes.
    invalidate(rideStoriesProvider(rideKey));
    // Un groupe ajouté ou retiré, un capitaine qui change : qui lit quoi.
    invalidate(rideConversationsProvider(rideKey));
  }
  invalidate(publicationFeedProvider);
  invalidate(publicationFeedCountProvider);
  invalidate(teamDashboardProvider);
  invalidate(nextRideProvider);
  invalidate(weekEventsProvider);
  invalidate(calendarMonthProvider);
  invalidate(rideTemplateListProvider);
  invalidate(rideTemplateDetailProvider);
}
