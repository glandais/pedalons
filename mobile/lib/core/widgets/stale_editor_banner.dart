import 'package:dio/dio.dart';
import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../pdl/pdl.dart';
import '../theme/pdl_icons.dart';

/// Le bandeau d'un éditeur dont la relecture a échoué alors que le formulaire
/// était ouvert (ledger `MOB-239`) : le canal de changements relit l'objet
/// quand quelqu'un d'autre le modifie ou le supprime. Le formulaire reste, avec
/// la saisie en cours ; le bandeau dit seulement ce qui se passe.
///
/// Un 404 ou un 410 : l'objet a été supprimé (ou n'est plus accessible), et
/// l'enregistrement échouera. Toute autre erreur : la page n'a pas pu être
/// relue, le formulaire garde la version chargée à l'ouverture.
class StaleEditorBanner extends StatelessWidget {
  const StaleEditorBanner({super.key, required this.error});

  final Object error;

  static bool isGone(Object error) {
    final int? status = error is DioException
        ? error.response?.statusCode
        : null;
    return status == 404 || status == 410;
  }

  @override
  Widget build(BuildContext context) => PdlBanner(
    tone: PdlBannerTone.warn,
    icon: PdlIcons.warning,
    message: isGone(error)
        ? 'common.staleEditor.gone'.tr()
        : 'common.staleEditor.failed'.tr(),
  );
}
