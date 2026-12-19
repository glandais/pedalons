import 'package:pedalons/api/generated/export.dart' as api;

/// Valeurs neutres des champs calculés du contrat 13.7.0 (docs/LEDGER_*.md
/// API-176) : ce que le backend répond à quelqu'un qui n'est pas membre de
/// l'équipe — rien à modifier, ni inscription, ni noms, ni commentaires.
const api.ContentPermissionsDto kNoPermissions = api.ContentPermissionsDto(
  canEdit: false,
  canDelete: false,
  indexable: false,
);

const api.ContentVisibilitiesDto kAllContentVisibilities =
    api.ContentVisibilitiesDto(
      ride: _all,
      rideTemplate: _all,
      route: _all,
      post: _all,
      trip: _all,
      teamPage: _all,
      ad: <api.Visibility>[api.Visibility.team],
    );

const List<api.Visibility> _all = <api.Visibility>[
  api.Visibility.team,
  api.Visibility.publicUnlisted,
  api.Visibility.public,
];

/// Le bloc `permissions` que le backend calcule pour un appelant (docs/
/// LEDGER_*.md MOB-137), tel que les écrans le lisent désormais : un membre
/// s'inscrit, voit les noms et commente ; un organisateur ou un administrateur
/// de l'équipe modifie et supprime ; l'administration de la plateforme peut
/// tout. Les jeux d'essai qui disaient « membre » par « Mes équipes » le disent
/// maintenant par ce bloc, comme le serveur.
api.ContentPermissionsDto permissionsFor({
  required bool member,
  String? role,
  bool platformAdmin = false,
}) {
  final bool manage =
      platformAdmin || (member && (role == 'ORGANIZER' || role == 'ADMIN'));
  final bool reads = member || platformAdmin;
  return api.ContentPermissionsDto(
    canEdit: manage,
    canDelete: manage,
    indexable: false,
    canRegister: reads,
    canComment: reads,
    canSeeParticipants: reads,
    canReport: true,
    allowedVisibilities: _all,
  );
}

/// `TeamDetailDto.allowedContentVisibilities` comme le backend le calcule
/// pour une équipe de visibilité [teamVisibility] : depuis `API-228`, les trois
/// valeurs pour toute équipe, privée comprise (lisible par lien seulement), les
/// annonces restant « Équipe ».
api.ContentVisibilitiesDto contentVisibilitiesFor(String teamVisibility) =>
    kAllContentVisibilities;

/// Une réponse où le backend ne permet que « Équipe » partout : ce que rend
/// encore le contrat pour les annonces — de quoi tester le champ qui se tait
/// quand une seule valeur est permise.
const List<api.Visibility> _teamOnly = <api.Visibility>[api.Visibility.team];
const api.ContentVisibilitiesDto kTeamOnlyContentVisibilities =
    api.ContentVisibilitiesDto(
      ride: _teamOnly,
      rideTemplate: _teamOnly,
      route: _teamOnly,
      post: _teamOnly,
      trip: _teamOnly,
      teamPage: _teamOnly,
      ad: _teamOnly,
    );

/// Le bloc `permissions` d'une équipe (contrat 21.4.0, docs/LEDGER_*.md
/// API-279) tel que le backend le répond à quelqu'un qui n'est pas membre :
/// rien à créer, rien à modifier. L'app ne le lit pas encore ; ses écrans
/// décident par `role`.
const api.TeamPermissionsDto kNoTeamPermissions = api.TeamPermissionsDto(
  canCreateRide: false,
  canCreateTrip: false,
  canCreateRoute: false,
  canCreatePost: false,
  canCreateAd: false,
  canEditTeam: false,
);
