import 'package:easy_localization/easy_localization.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../keys.dart';
import '../../../moderation/presentation/moderation_menu.dart';
import '../../domain/team_member_limit.dart';

/// Les demandes d'adhésion en tête de « Membres » (ledger `API-341`) : une
/// carte par demande, les places qui restent, Accepter et Refuser.
class TeamJoinRequestsSection extends StatelessWidget {
  const TeamJoinRequestsSection({
    super.key,
    required this.team,
    required this.requests,
    required this.platformAdmin,
    required this.enabled,
    required this.onAccept,
    required this.onDecline,
  });

  final TeamDetailDto team;
  final JoinRequestListResponse requests;

  /// Exempte du plafond de l'offre : accepte même à une équipe complète.
  final bool platformAdmin;

  /// Faux pendant une écriture.
  final bool enabled;

  final void Function(TeamJoinRequestDto request) onAccept;
  final void Function(TeamJoinRequestDto request) onDecline;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final int total = requests.total;
    final int? limit = team.memberLimit;
    final int places = limit == null ? 0 : limit - team.memberCount;
    final bool canAccept = enabled && (platformAdmin || !isTeamFull(team));

    return Padding(
      key: keys.teamAdminMembers.joinRequests,
      padding: const EdgeInsets.fromLTRB(
        PdlSpacing.section,
        PdlSpacing.section,
        PdlSpacing.section,
        0,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          PdlSectionHeader(
            title: 'teams.joinRequests.title'.plural(
              total,
              namedArgs: <String, String>{'count': '$total'},
            ),
          ),
          if (limit != null)
            Text(
              places > 0
                  ? 'teams.joinRequests.places'.plural(
                      places,
                      namedArgs: <String, String>{'count': '$places'},
                    )
                  : 'teams.joinRequests.noPlace'.tr(),
              style: t.xs.copyWith(color: c.textDimmed),
            ),
          for (final TeamJoinRequestDto request
              in requests.requests) ...<Widget>[
            const SizedBox(height: PdlSpacing.chipGap),
            _RequestCard(
              key: keys.teamAdminMembers.joinRequest(request.id),
              team: team,
              request: request,
              enabled: enabled,
              canAccept: canAccept,
              onAccept: () => onAccept(request),
              onDecline: () => onDecline(request),
            ),
          ],
        ],
      ),
    );
  }
}

class _RequestCard extends StatelessWidget {
  const _RequestCard({
    super.key,
    required this.team,
    required this.request,
    required this.enabled,
    required this.canAccept,
    required this.onAccept,
    required this.onDecline,
  });

  final TeamDetailDto team;
  final TeamJoinRequestDto request;
  final bool enabled;
  final bool canAccept;
  final VoidCallback onAccept;
  final VoidCallback onDecline;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final PublicUserDto user = request.user;
    final DateTime? sentAt = DateTime.tryParse(request.createdAt);
    final String? message = request.message;

    return PdlCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Row(
            children: <Widget>[
              PdlAvatar(
                name: user.displayName,
                imageUrl: user.avatarUrl,
                size: 40,
              ),
              const SizedBox(width: PdlSpacing.cardTight),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    Text(user.displayName, style: t.cardTitle),
                    if (sentAt != null)
                      Text(
                        AppFormatters.formatRelative(sentAt),
                        style: t.xs.copyWith(color: c.textDimmed),
                      ),
                  ],
                ),
              ),
              ModerationMoreButton(
                key: keys.teamAdminMembers.requestMore(request.id),
                onPressed: enabled
                    ? () => showModerationMenu(
                        context,
                        title: user.displayName,
                        subject: ModerationSubject(
                          teamSlug: team.slug,
                          type: ReportTargetType.member,
                          id: user.id,
                          teamName: team.name,
                          memberName: user.displayName,
                          joinRequestId: request.id,
                        ),
                      )
                    : null,
              ),
            ],
          ),
          // Du texte brut, sauts de ligne compris.
          if (message != null && message.isNotEmpty) ...<Widget>[
            const SizedBox(height: PdlSpacing.chipGap),
            Text(message, style: t.body),
          ],
          const SizedBox(height: PdlSpacing.cardTight),
          Row(
            children: <Widget>[
              Expanded(
                child: PdlButton(
                  key: keys.teamAdminMembers.declineRequest(request.id),
                  label: 'teams.joinRequests.decline'.tr(),
                  variant: PdlButtonVariant.outline,
                  size: PdlButtonSize.sm,
                  fullWidth: true,
                  wrapLabel: true,
                  enabled: enabled,
                  onPressed: onDecline,
                ),
              ),
              const SizedBox(width: PdlSpacing.chipGap),
              Expanded(
                child: PdlButton(
                  key: keys.teamAdminMembers.acceptRequest(request.id),
                  label: 'teams.joinRequests.accept'.tr(),
                  size: PdlButtonSize.sm,
                  fullWidth: true,
                  wrapLabel: true,
                  enabled: canAccept,
                  onPressed: onAccept,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
