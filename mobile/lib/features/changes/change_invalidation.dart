import '../../api/generated/export.dart';
import '../../core/utils/invalidate.dart';
import '../feed/providers/publication_feed_provider.dart';
import '../gpxtools/providers/gpx_preview_provider.dart';
import '../home/providers/next_ride_provider.dart';
import '../rides/providers/ride_changes.dart';
import '../rides/providers/ride_detail_provider.dart';
import '../rides/providers/ride_weather_provider.dart';
import '../routes/providers/route_changes.dart';
import '../routes/providers/route_detail_provider.dart';
import '../routes/providers/route_list_provider.dart';
import '../routes/providers/route_retouch_provider.dart';
import '../tags/providers/team_tags_provider.dart';
import '../teams/providers/team_dashboard_provider.dart';
import '../teams/providers/team_providers.dart';
import '../trips/providers/trip_detail_provider.dart';
import '../trips/providers/trip_editor_providers.dart';
import '../trips/providers/trip_weather_provider.dart';

/// La table de traduction du canal de changements (ledger `MOB-210`) : un
/// événement du serveur, des providers à relire. Pure côté décision — elle ne
/// reçoit que l'`invalidate` d'une `Ref` — donc testable avec un
/// `ProviderContainer`. Le pendant du site, `lib/changeInvalidation.ts`.
///
/// L'événement n'est qu'un signal : on relit, avec l'authentification
/// habituelle, ce que l'écran affiche. Une nature inconnue est ignorée (le
/// serveur en ajoutera), un événement sans nature connue ne change rien.
///
/// * `WEATHER` seule : seulement la météo de l'objet ;
/// * `THUMBNAIL` (avec ou sans `WEATHER`) : seulement ce qui montre une
///   vignette (fil, tableau de bord, « Ma prochaine sortie », listes de
///   parcours) — pas le détail, la météo ni le calendrier (ledger `MOB-237`) ;
/// * toute autre nature : ce que fait l'écran qui vient d'écrire
///   (`notifyRideChanged`, `notifyTripChanged`, `notifyRouteChanged`,
///   `notifyGpxPreviewChanged`) ;
/// * un parcours dont le tracé, l'altitude HD, la suppression ou la
///   restauration change relit en plus les sorties et les voyages (détails,
///   météo, fils : distances et heures de fin) et relit **sur place** les
///   géométries de leurs cartes ([reloadGeometries]). L'app ne sait pas quelles
///   sorties utilisent le parcours : les familles entières sont invalidées, et
///   seules celles qu'un écran affiche se relisent. `ELEVATION_HD` seule ne
///   relit que les détails et les géométries, pas les listes (`MOB-237`) : un
///   import passe en HD quelques secondes après, le plus souvent sans être
///   utilisé nulle part.
const Set<String> kKnownChangeNatures = <String>{
  'CREATED',
  'EDITED',
  'STATUS',
  'TRACK',
  'ELEVATION_HD',
  'DELETED',
  'RESTORED',
  'WEATHER',
  'THUMBNAIL',
};

/// Les natures d'un parcours qui changent ce que montrent les sorties et les
/// voyages qui l'utilisent, listes comprises (tracé, distances, heures de
/// fin). La vignette, non ; l'altitude HD seulement leurs détails.
const Set<String> _kRouteDrawingNatures = <String>{
  'TRACK',
  'DELETED',
  'RESTORED',
};

/// Seules natures d'un événement qui ne change qu'une image (et la météo).
bool _thumbnailOnly(Set<String> natures) =>
    natures.contains('THUMBNAIL') &&
    natures.every((String n) => n == 'THUMBNAIL' || n == 'WEATHER');

/// [reloadGeometries] relit sur place les géométries de parcours des cartes
/// ([slug] du parcours, null pour tous) : une invalidation les viderait.
void invalidateForChange(
  Invalidate invalidate,
  ChangeEventDto event, {
  required void Function(String? routeSlug) reloadGeometries,
}) {
  // Une nouvelle adresse (ledger `API-260`) : ce qui est ouvert sous l'ancienne
  // se relit aussi — le serveur résout un ancien slug.
  final String? previous = event.previousSlug;
  if (previous != null && previous != event.slug) {
    invalidateForChange(
      invalidate,
      event.copyWith(slug: previous, previousSlug: null),
      reloadGeometries: reloadGeometries,
    );
  }
  final Set<String> natures = event.natures
      .where(kKnownChangeNatures.contains)
      .toSet();
  if (natures.isEmpty) return;
  final bool weatherOnly = natures.length == 1 && natures.contains('WEATHER');
  final bool thumbnailOnly = _thumbnailOnly(natures);
  final bool withWeather = natures.contains('WEATHER');
  final String? team = event.team;
  final String? slug = event.slug;

  switch (event.type) {
    case ChangeEventDtoTypeType.ride:
      final RideKey? key = team != null && slug != null
          ? RideKey(teamSlug: team, rideSlug: slug)
          : null;
      if (weatherOnly) {
        if (key != null) invalidate(rideWeatherProvider(key));
      } else if (thumbnailOnly) {
        if (withWeather && key != null) invalidate(rideWeatherProvider(key));
        _invalidateThumbnails(invalidate);
      } else {
        invalidateRideChanged(invalidate, rideKey: key);
      }
    case ChangeEventDtoTypeType.trip:
      final TripKey? key = team != null && slug != null
          ? TripKey(teamSlug: team, tripSlug: slug)
          : null;
      if (weatherOnly) {
        if (key != null) invalidate(tripWeatherProvider(key));
      } else if (thumbnailOnly) {
        if (withWeather && key != null) invalidate(tripWeatherProvider(key));
        _invalidateThumbnails(invalidate);
      } else if (team != null) {
        invalidateTripChanged(invalidate, teamSlug: team, tripKey: key);
      }
    case ChangeEventDtoTypeType.route:
      if (weatherOnly || team == null) return;
      if (thumbnailOnly) {
        // Les listes de parcours, le tableau de bord, et la carte « Ma
        // prochaine sortie » dont la vignette de groupe est celle du parcours
        // (`MOB-240`).
        invalidate(routeListProvider);
        invalidate(routePreviewProvider);
        invalidate(teamDashboardProvider);
        invalidate(nextRideProvider);
        return;
      }
      invalidateRouteChanged(
        invalidate,
        teamSlug: team,
        routeKey: slug == null
            ? null
            : RouteKey(teamSlug: team, routeSlug: slug),
      );
      if (natures.any(_kRouteDrawingNatures.contains)) {
        // `rideRouteGeometriesProvider` ne relit de lui-même que si la liste
        // des parcours de la sortie change : un parcours passé en HD, non.
        reloadGeometries(slug);
        invalidateRideChanged(invalidate);
        invalidateTripChanged(invalidate, teamSlug: team);
        invalidate(rideDetailProvider);
        invalidate(rideWeatherProvider);
        invalidate(tripDetailProvider);
        invalidate(tripWeatherProvider);
      } else if (natures.contains('ELEVATION_HD')) {
        // Profils, dénivelés et géométries des sorties et des voyages
        // affichés ; leur météo suit par ses propres événements `WEATHER`
        // (le serveur la replanifie sur l'altitude HD).
        reloadGeometries(slug);
        invalidate(rideDetailProvider);
        invalidate(tripDetailProvider);
      }
    case ChangeEventDtoTypeType.preview:
      if (weatherOnly) {
        invalidate(gpxPreviewWeatherProvider(event.id));
      } else {
        invalidateGpxPreviewChanged(invalidate, previewId: event.id);
      }
    case ChangeEventDtoTypeType.$unknown:
      return;
  }
}

/// Ce qui montre la vignette d'une sortie ou d'un voyage.
void _invalidateThumbnails(Invalidate invalidate) {
  invalidate(publicationFeedProvider);
  invalidate(teamDashboardProvider);
  invalidate(nextRideProvider);
}

/// `resync`, reconnexion, retour au premier plan : des signaux ont pu être
/// perdus, toutes les familles « calculées » sont relues (détails, météo,
/// géométries, parcours, aperçus, fils). Invalider ce que personne n'écoute ne
/// coûte rien ; ce qui est affiché se relit.
///
/// La fiche des équipes et « Mes équipes » aussi (docs/LEDGER_*.md MOB-257) :
/// le canal ne porte aucun événement de réglages d'équipe, et ces deux
/// providers ne sont jamais libérés — un module coupé depuis le site restait
/// affiché jusqu'au redémarrage.
void invalidateAllComputed(
  Invalidate invalidate, {
  required void Function(String? routeSlug) reloadGeometries,
}) {
  invalidate(teamDetailProvider);
  invalidate(myTeamsProvider);
  invalidateRideChanged(invalidate);
  invalidate(rideDetailProvider);
  invalidate(rideWeatherProvider);
  invalidate(tripDetailProvider);
  invalidate(tripWeatherProvider);
  reloadGeometries(null);
  invalidate(teamTagsProvider);
  // Les listes de parcours, leur tableau de bord et les caches de l'éditeur :
  // ce que `notifyRouteChanged` invalide sans clé, toutes équipes confondues.
  invalidateRouteChanged(invalidate, teamSlug: '');
  invalidate(routeDetailProvider);
  invalidate(routeUsagesProvider);
  invalidate(routeRetouchOfferProvider);
  invalidateGpxPreviewChanged(invalidate);
  invalidate(gpxPreviewProvider);
  invalidate(gpxPreviewWeatherProvider);
}
