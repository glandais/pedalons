import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../api/generated/export.dart';
import '../../../api/pedalons_api_client.dart';

final rideRepositoryProvider = Provider<RideRepository>((ref) {
  return RideRepository(ref.watch(ridesClientProvider));
});

class RideRepository {
  final RidesClient _ridesClient;

  RideRepository(this._ridesClient);

  /// Le détail d'une sortie, groupes peuplés.
  ///
  /// C'est la **seule** source de `groups[]` : une ligne de liste renvoie
  /// `List.of()` côté serveur (`RideDto.fromListItem`), donc rien ne se dérive
  /// d'un item de fil.
  Future<RideDto> getRide(String teamSlug, String rideSlug) {
    return _ridesClient.getRide(teamSlug: teamSlug, rideSlug: rideSlug);
  }

  /// La météo d'une sortie : au départ, puis le long du parcours de chaque
  /// groupe.
  ///
  /// Toujours 200 dès que la sortie est lisible : l'état est dans
  /// `RideWeatherDto.status`, et un 404 signifie que la sortie ne l'est pas.
  /// Le serveur ne lit que son cache, jamais le fournisseur : l'appel est
  /// donc bon marché, et le recharger ne « force » aucune prévision.
  Future<RideWeatherDto> getRideWeather(String teamSlug, String rideSlug) {
    return _ridesClient.getRideWeather(teamSlug: teamSlug, rideSlug: rideSlug);
  }

  /// Rejoindre un groupe.
  Future<RideParticipationDto> joinGroup(
    String teamSlug,
    String rideSlug,
    String groupId,
  ) {
    return _ridesClient.joinGroup(
      teamSlug: teamSlug,
      rideSlug: rideSlug,
      groupId: groupId,
    );
  }

  /// Quitter un groupe. Un **seul** appel : `registeredGroupId` désigne le
  /// groupe à quitter, il n'y a jamais à boucler sur `groups[]`.
  Future<void> leaveGroup(String teamSlug, String rideSlug, String groupId) {
    return _ridesClient.leaveGroup(
      teamSlug: teamSlug,
      rideSlug: rideSlug,
      groupId: groupId,
    );
  }

  /// Passer dans [groupId] depuis le groupe où l'on est inscrit : **un**
  /// appel, une transaction côté serveur, sous le même verrou que `join`
  /// (ledger `API-171`). 201 quand l'inscription a changé, 200 quand on y
  /// était déjà ; refusé (`NOT_REGISTERED`) sans inscription dans la sortie.
  Future<RideParticipationDto> switchGroup(
    String teamSlug,
    String rideSlug,
    String groupId,
  ) {
    return _ridesClient.switchGroup(
      teamSlug: teamSlug,
      rideSlug: rideSlug,
      groupId: groupId,
    );
  }

  /// Écrire aux personnes inscrites — à toutes, ou au seul groupe [groupId]
  /// (ledger `NOTIF-33`). Rend le nombre de personnes à qui le message part.
  Future<int> sendMessage(
    String teamSlug,
    String rideSlug,
    String message, {
    String? groupId,
  }) async {
    final RideMessageAnswer answer = await _ridesClient.sendRideMessage(
      teamSlug: teamSlug,
      rideSlug: rideSlug,
      body: RideMessageRequest(message: message, groupId: groupId),
    );
    return answer.recipientCount;
  }

  /// Combien de personnes une annulation préviendrait en push (ledger
  /// `NOTIF-34`) : un nombre, jamais qui. Demande le droit de modifier la
  /// sortie.
  Future<PushReachDto> cancellationReach(String teamSlug, String rideSlug) {
    return _ridesClient.getRideCancellationReach(
      teamSlug: teamSlug,
      rideSlug: rideSlug,
    );
  }

  /// Ce qui a été écrit après la sortie, et les groupes où l'appelant peut
  /// écrire (ledger `API-347`).
  Future<RideStoriesResponse> getStories(String teamSlug, String rideSlug) {
    return _ridesClient.getRideStories(teamSlug: teamSlug, rideSlug: rideSlug);
  }

  /// Écrit le texte d'un groupe, entier : un champ absent est vidé.
  /// [expectedVersion] est la version lue, `null` si aucun texte n'a été vu.
  Future<RideGroupStoryDto> saveStory(
    String teamSlug,
    String rideSlug,
    String groupId, {
    String? turnout,
    String? text,
    int? expectedVersion,
  }) {
    return _ridesClient.saveRideStory(
      teamSlug: teamSlug,
      rideSlug: rideSlug,
      groupId: groupId,
      body: RideStoryRequest(
        turnout: turnout,
        text: text,
        expectedVersion: expectedVersion,
      ),
    );
  }

  /// Le pointage au départ d'un groupe (ledger `API-348`) : qui peut pointer
  /// seulement.
  Future<RollCallDto> getRollCall(
    String teamSlug,
    String rideSlug,
    String groupId,
  ) {
    return _ridesClient.getRollCall(
      teamSlug: teamSlug,
      rideSlug: rideSlug,
      groupId: groupId,
    );
  }

  /// Envoie les seules coches qui ont changé ; répond la liste relue.
  Future<RollCallDto> markRollCall(
    String teamSlug,
    String rideSlug,
    String groupId,
    Map<String, bool> marks,
  ) {
    return _ridesClient.markRollCall(
      teamSlug: teamSlug,
      rideSlug: rideSlug,
      groupId: groupId,
      body: RollCallRequest(
        marks: <RollCallMark>[
          for (final MapEntry<String, bool> m in marks.entries)
            RollCallMark(userId: m.key, present: m.value),
        ],
      ),
    );
  }

  // --- Organisateur (docs/LEDGER_*.md MOB-80) ---------------------------
  //
  // Les droits sont ceux du serveur (`RideAccessChecker`) : organisateur ou
  // administrateur de l'équipe, modules sorties **et** parcours actifs. Le
  // client les lit par `canManageRides` (`domain/ride_permissions.dart`)
  // pour ne pas montrer un bouton qui finirait en 403.

  /// Crée une sortie. Les dates de [request] sont des heures murales du
  /// fuseau de la sortie (`RideForm.toRequest`).
  Future<RideDto> createRide(String teamSlug, RideRequest request) {
    return _ridesClient.createRide(teamSlug: teamSlug, body: request);
  }

  /// Réécrit une sortie. Le serveur applique **tous** les champs du PUT,
  /// absents compris : `leaderId`, `startPlaceId`, `endPlaceId` et les groupes
  /// doivent donc y figurer tels qu'ils sont, sinon ils sont effacés.
  Future<RideDto> updateRide(
    String teamSlug,
    String rideSlug,
    RideRequest request,
  ) {
    return _ridesClient.updateRide(
      teamSlug: teamSlug,
      rideSlug: rideSlug,
      body: request,
    );
  }

  /// Publier, dépublier, annuler ou rétablir : le `PATCH /status`, qui ne
  /// touche à rien d'autre — pas même aux tags, qu'un PUT recopié depuis un
  /// détail périmé pourrait renvoyer supprimés (`TAG_INVALID`).
  Future<RideDto> changeStatus(
    String teamSlug,
    String rideSlug,
    Status status,
  ) {
    return _ridesClient.changeRideStatus(
      teamSlug: teamSlug,
      rideSlug: rideSlug,
      body: StatusChangeRequest(status: status.toJson()),
    );
  }

  /// Change l'adresse (le slug) d'une sortie. Les liens vers l'ancienne ne
  /// mènent plus nulle part : l'écran repart de la nouvelle.
  Future<RideDto> changeSlug(String teamSlug, String rideSlug, String slug) {
    return _ridesClient.changeRideSlug(
      teamSlug: teamSlug,
      rideSlug: rideSlug,
      body: SlugChangeRequest(slug: slug),
    );
  }

  /// Suppression **douce** : la sortie reste lisible par les administrateurs
  /// de l'équipe (`IncludeDeletedService` : rôle ADMIN, pas organisateur),
  /// marquée `deleted`, et [undeleteRide] la ramène.
  Future<void> deleteRide(String teamSlug, String rideSlug) {
    return _ridesClient.deleteRide(teamSlug: teamSlug, rideSlug: rideSlug);
  }

  Future<RideDto> undeleteRide(String teamSlug, String rideSlug) {
    return _ridesClient.undeleteRide(teamSlug: teamSlug, rideSlug: rideSlug);
  }

  /// Efface pour de bon une sortie déjà supprimée (irréversible).
  Future<void> purgeRide(String teamSlug, String rideSlug) {
    return _ridesClient.purgeRide(teamSlug: teamSlug, rideSlug: rideSlug);
  }
}
