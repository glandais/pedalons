import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../api/pedalons_api_client.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/enum_colors.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../keys.dart';
import '../../../oauth/presentation/widgets/oauth_scope_list.dart';
import '../../data/profile_repository.dart';
import 'confirm_sheet.dart';
import 'paired_devices_section.dart';

/// Les applications que la personne a autorisées par OAuth, avec ce qu'elles
/// peuvent faire (docs/LEDGER_*.md API-270, MOB-248).
final authorizedApplicationsProvider =
    FutureProvider<List<AuthorizedApplicationDto>>((ref) async {
      // Surveillé pour relire la liste à chaque changement de session.
      final String? token = ref.watch(accessTokenHolderProvider);
      if (token == null) return const <AuthorizedApplicationDto>[];
      return ref.read(profileRepositoryProvider).listAuthorizedApplications();
    });

/// « Applications autorisées » : une ligne par application — nom, identifiant,
/// ce qu'elle peut faire, depuis quand, la dernière utilisation, les
/// connexions actives — et « Retirer l'accès », qui efface l'accord et coupe
/// ses connexions d'un coup. Même contenu que la carte du site
/// (`AuthorizedApplicationsManager`).
class AuthorizedApplicationsCard extends ConsumerStatefulWidget {
  const AuthorizedApplicationsCard({super.key});

  @override
  ConsumerState<AuthorizedApplicationsCard> createState() =>
      _AuthorizedApplicationsCardState();
}

class _AuthorizedApplicationsCardState
    extends ConsumerState<AuthorizedApplicationsCard> {
  String? _busy;
  String? _error;

  Future<void> _revoke(AuthorizedApplicationDto app) async {
    final bool confirmed = await confirmDestructive(
      context,
      title: 'profile.authorizedApps.revokeTitle'.tr(
        namedArgs: <String, String>{'application': app.applicationName},
      ),
      message: 'profile.authorizedApps.revokeMessage'.tr(
        namedArgs: <String, String>{'application': app.applicationName},
      ),
      confirmLabel: 'profile.authorizedApps.revoke'.tr(),
    );
    if (!confirmed || !mounted) return;

    setState(() {
      _busy = app.clientId;
      _error = null;
    });
    try {
      await ref
          .read(profileRepositoryProvider)
          .revokeAuthorizedApplication(app.clientId);
      ref.invalidate(authorizedApplicationsProvider);
      // Les connexions de l'application s'arrêtent : l'autre carte se relit.
      ref.invalidate(pairedDevicesProvider);
      if (mounted) setState(() => _busy = null);
    } catch (error, stackTrace) {
      if (!mounted) return;
      setState(() {
        _busy = null;
        _error = getErrorMessage(error, stackTrace);
      });
    }
  }

  String _subtitle(AuthorizedApplicationDto app) {
    final DateTime? since = AppFormatters.tryParseDisplayTime(app.authorizedAt);
    final DateTime? last = app.lastUsedAt == null
        ? null
        : AppFormatters.tryParseDisplayTime(app.lastUsedAt!);
    final List<String> parts = <String>[
      if (since != null)
        'profile.authorizedApps.authorizedOn'.tr(
          namedArgs: <String, String>{
            'date': AppFormatters.formatLongDateWithoutWeekday(since),
          },
        ),
      if (last != null)
        'profile.authorizedApps.lastUsed'.tr(
          namedArgs: <String, String>{
            'when': AppFormatters.formatRelative(last),
          },
        ),
      if (app.activeSessions > 0)
        'profile.authorizedApps.sessions'.plural(
          app.activeSessions,
          args: <String>[AppFormatters.formatNumber(app.activeSessions)],
        ),
    ];
    return parts.join(' · ');
  }

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final AsyncValue<List<AuthorizedApplicationDto>> apps = ref.watch(
      authorizedApplicationsProvider,
    );
    final List<AuthorizedApplicationDto> list =
        apps.value ?? const <AuthorizedApplicationDto>[];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        PdlCard(
          padding: PdlCardPadding.none,
          child: Column(
            children: <Widget>[
              if (apps.isLoading && list.isEmpty)
                const Padding(
                  padding: EdgeInsets.all(PdlSpacing.section),
                  child: PdlSkeleton(height: 44),
                ),
              for (int i = 0; i < list.length; i++)
                _row(list[i], c, t, showDivider: i < list.length - 1),
              if (list.isEmpty && !apps.isLoading)
                PdlSettingRow(
                  key: keys.profile.noAuthorizedApp,
                  title: 'profile.authorizedApps.none'.tr(),
                ),
            ],
          ),
        ),
        if (_error != null) ...<Widget>[
          const SizedBox(height: PdlSpacing.chipGap),
          PdlBanner(tone: PdlBannerTone.danger, message: _error!),
        ],
      ],
    );
  }

  Widget _row(
    AuthorizedApplicationDto app,
    PdlColors c,
    PdlTypography t, {
    required bool showDivider,
  }) {
    final List<OAuthScope> scopes = <OAuthScope>[
      for (final OAuthScope s in app.scopes)
        if (oauthScopeKey(s) != null) s,
    ];
    return Column(
      key: keys.profile.authorizedApp(app.clientId),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        PdlSettingRow(
          icon: PdlIcons.devices,
          title: app.applicationName,
          subtitle: _subtitle(app),
          trailing: IconButton(
            key: keys.profile.revokeAuthorizedApp(app.clientId),
            icon: Icon(PdlIcons.close, size: 20, color: c.textDimmed),
            // Le libellé **nomme l'application** : plusieurs lignes, un seul
            // « Retirer l'accès » ne dit pas lequel.
            tooltip: 'profile.authorizedApps.revokeSemantic'.tr(
              namedArgs: <String, String>{'application': app.applicationName},
            ),
            constraints: const BoxConstraints.tightFor(
              width: PdlMetrics.tapTarget,
              height: PdlMetrics.tapTarget,
            ),
            onPressed: _busy != null ? null : () => _revoke(app),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(
            PdlSpacing.section,
            0,
            PdlSpacing.section,
            PdlSpacing.cardTight,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              if (app.clientKind == 'BUILTIN') ...<Widget>[
                Text(
                  'profile.authorizedApps.builtin'.tr(),
                  key: keys.profile.authorizedAppBuiltin(app.clientId),
                  style: t.xs,
                ),
                const SizedBox(height: PdlSpacing.badgeGap),
              ],
              if (app.clientKind == 'METADATA_DOCUMENT') ...<Widget>[
                Text(
                  'profile.authorizedApps.describedBy'.tr(
                    namedArgs: <String, String>{'host': app.clientHost ?? ''},
                  ),
                  key: keys.profile.authorizedAppDescribedBy(app.clientId),
                  style: t.xs,
                ),
                const SizedBox(height: PdlSpacing.badgeGap),
              ],
              Text(app.clientId, style: t.mono.copyWith(color: c.textDimmed)),
              if (scopes.isNotEmpty) ...<Widget>[
                const SizedBox(height: PdlSpacing.badgeGap),
                Wrap(
                  spacing: PdlSpacing.badgeGap,
                  runSpacing: PdlSpacing.badgeGap,
                  children: <Widget>[
                    for (final OAuthScope s in scopes)
                      PdlBadge(
                        label: oauthScopeShort(s),
                        tone: PdlFamily.gray.soft(c),
                      ),
                  ],
                ),
              ],
              if (!app.remembered) ...<Widget>[
                const SizedBox(height: PdlSpacing.badgeGap),
                Text(
                  'profile.authorizedApps.notRemembered'.tr(),
                  key: keys.profile.authorizedAppNotRemembered(app.clientId),
                  style: t.xs,
                ),
              ],
            ],
          ),
        ),
        if (showDivider) Divider(height: 1, color: c.border),
      ],
    );
  }
}
