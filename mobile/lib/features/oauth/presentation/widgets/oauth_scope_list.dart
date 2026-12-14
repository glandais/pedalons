import 'package:easy_localization/easy_localization.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/material.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/enum_colors.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../keys.dart';

/// La clé de traduction d'un scope (`oauth.scopes.<clé>.title`, `.description`,
/// `.short`) ; `null` pour une valeur que cette version de l'app ne connaît
/// pas.
String? oauthScopeKey(OAuthScope scope) => switch (scope) {
  OAuthScope.openid => 'openid',
  OAuthScope.profile => 'profile',
  OAuthScope.email => 'email',
  OAuthScope.read => 'read',
  OAuthScope.participate => 'participate',
  OAuthScope.content => 'content',
  OAuthScope.teamAdmin => 'teamAdmin',
  OAuthScope.$unknown => null,
};

/// Le libellé court d'un scope, pour un badge (docs/LEDGER_*.md API-270).
String oauthScopeShort(OAuthScope scope) {
  final String? key = oauthScopeKey(scope);
  return key == null ? '' : 'oauth.scopes.$key.short'.tr();
}

/// Ce que l'application demande, une ligne par autorisation, dans l'ordre reçu
/// — le pendant d'`OAuthScopeList` du site (docs/LEDGER_*.md API-270,
/// MOB-248).
///
/// Un badge « Nouveau » marque les lignes de [newScopes] quand [newScopes]
/// n'est pas tout [scopes] : un accord existait, et c'est ce qui s'y ajoute.
/// Une valeur inconnue de cette version de l'app n'est pas montrée : le serveur
/// ne la rend que s'il est plus récent, et ne l'accorderait pas sans écran.
class OAuthScopeList extends StatelessWidget {
  const OAuthScopeList({
    super.key,
    required this.scopes,
    this.newScopes = const <OAuthScope>[],
  });

  final List<OAuthScope> scopes;
  final List<OAuthScope> newScopes;

  static IconData _icon(OAuthScope scope) => switch (scope) {
    OAuthScope.openid => PdlIcons.person,
    OAuthScope.profile => PdlIcons.profile,
    OAuthScope.email => PdlIcons.email,
    OAuthScope.read => PdlIcons.list,
    OAuthScope.participate => PdlIcons.people,
    OAuthScope.content => PdlIcons.edit,
    OAuthScope.teamAdmin => PdlIcons.admin,
    OAuthScope.$unknown => PdlIcons.info,
  };

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final bool showNew =
        newScopes.isNotEmpty && newScopes.length != scopes.length;
    final List<OAuthScope> shown = <OAuthScope>[
      for (final OAuthScope s in scopes)
        if (oauthScopeKey(s) != null) s,
    ];
    return Column(
      key: keys.oauth.scopeList,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        for (final OAuthScope scope in shown)
          Padding(
            key: keys.oauth.scope(scope),
            padding: const EdgeInsets.symmetric(vertical: PdlSpacing.badgeGap),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                ExcludeSemantics(
                  child: Icon(_icon(scope), size: 22, color: c.primary),
                ),
                const SizedBox(width: PdlSpacing.chipGap),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Wrap(
                        spacing: PdlSpacing.badgeGap,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: <Widget>[
                          Text(
                            'oauth.scopes.${oauthScopeKey(scope)}.title'.tr(),
                            style: t.body.copyWith(fontWeight: FontWeight.w600),
                          ),
                          if (showNew && newScopes.contains(scope))
                            PdlBadge(
                              key: keys.oauth.scopeNew(scope),
                              label: 'oauth.confirm.new'.tr(),
                              tone: PdlFamily.indigo.soft(c),
                            ),
                        ],
                      ),
                      Text(
                        'oauth.scopes.${oauthScopeKey(scope)}.description'.tr(),
                        style: t.sub.copyWith(color: c.textDimmed),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}
