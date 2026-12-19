import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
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
/// Une valeur que cette version de l'app ne sait pas nommer (un serveur plus
/// récent que l'app installée) n'est jamais masquée : « Autoriser » transmet
/// le `scope` du lien tel quel, donc l'accorde. Elle se lit en **une** ligne
/// générique « Une autre autorisation », en fin de liste, jamais sous le nom
/// brut du lien, qu'écrit le tiers (docs/LEDGER_*.md MOB-248).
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
    final bool showNew =
        newScopes.isNotEmpty && newScopes.length != scopes.length;
    final List<OAuthScope> shown = <OAuthScope>[
      for (final OAuthScope s in scopes)
        if (oauthScopeKey(s) != null) s,
    ];
    final bool hasUnknown = scopes.contains(OAuthScope.$unknown);
    return Column(
      key: keys.oauth.scopeList,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        for (final OAuthScope scope in shown)
          _row(
            context,
            rowKey: keys.oauth.scope(scope),
            scope: scope,
            labelKey: 'oauth.scopes.${oauthScopeKey(scope)}',
            isNew: showNew && newScopes.contains(scope),
          ),
        if (hasUnknown)
          _row(
            context,
            rowKey: keys.oauth.scopeUnknown,
            scope: OAuthScope.$unknown,
            labelKey: 'oauth.scopes.unknown',
            isNew: showNew && newScopes.contains(OAuthScope.$unknown),
          ),
      ],
    );
  }

  Widget _row(
    BuildContext context, {
    required Key rowKey,
    required OAuthScope scope,
    required String labelKey,
    required bool isNew,
  }) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    return Padding(
      key: rowKey,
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
                      '$labelKey.title'.tr(),
                      style: t.body.copyWith(fontWeight: FontWeight.w600),
                    ),
                    if (isNew)
                      PdlBadge(
                        key: keys.oauth.scopeNew(scope),
                        label: 'oauth.confirm.new'.tr(),
                        tone: PdlFamily.indigo.soft(c),
                      ),
                  ],
                ),
                Text(
                  '$labelKey.description'.tr(),
                  style: t.sub.copyWith(color: c.textDimmed),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
