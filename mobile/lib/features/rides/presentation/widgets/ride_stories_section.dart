import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/widgets/detail_section.dart';
import '../../../../keys.dart';
import '../../../auth/domain/auth_state.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../moderation/presentation/moderation_menu.dart';
import '../../domain/group_title.dart';
import '../../domain/ride_stories.dart';
import '../../providers/ride_detail_provider.dart';
import '../../providers/ride_stories_provider.dart';
import 'ride_story_sheet.dart';

/// « Après la sortie » (ledger `API-347`) : qui est venu et comment elle s'est
/// passée, une carte par groupe que le serveur rend — ceux qui ont un texte,
/// et ceux où l'appelant peut écrire. Rien ne se déduit ici d'un rôle :
/// `canEdit` et `canReport` viennent avec la réponse.
class RideStoriesSection extends ConsumerWidget {
  const RideStoriesSection({
    super.key,
    required this.rideKey,
    required this.ride,
    this.groupId,
    this.now,
  });

  final RideKey rideKey;
  final RideDto ride;

  /// Le groupe montré ; `null` sur « Tous », qui les montre tous.
  final String? groupId;

  /// Un instant, pour les tests ; maintenant sinon.
  final DateTime? now;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (!readsStories(ride, now ?? DateTime.now())) {
      return const SizedBox.shrink();
    }
    final AsyncValue<RideStoriesResponse> stories = ref.watch(
      rideStoriesProvider(rideKey),
    );
    // Une relecture ratée garde ce qui était déjà lu.
    final RideStoriesResponse? read = stories.value;
    final bool failed = read == null && stories.hasError;
    final List<(RideGroupDto, RideGroupStoryDto)> cards =
        <(RideGroupDto, RideGroupStoryDto)>[
          for (final RideGroupStoryDto entry
              in read?.groups ?? const <RideGroupStoryDto>[])
            if (entry.story != null || entry.canEdit)
              for (final RideGroupDto group in ride.groups)
                if (group.id == entry.groupId &&
                    (groupId == null || groupId == group.id))
                  (group, entry),
        ];
    if (cards.isEmpty && !failed) return const SizedBox.shrink();

    return Padding(
      // Le titre porte l'espace du dessus ; le bloc suivant vient dessous.
      padding: const EdgeInsets.only(bottom: PdlSpacing.section),
      child: DetailSection(
        key: keys.rideStory.section,
        title: 'rides.story.title'.tr(),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            if (failed)
              PdlBanner(
                tone: PdlBannerTone.warn,
                message: 'rides.story.loadError'.tr(),
                action: PdlButton(
                  key: keys.rideStory.retry,
                  label: 'common.retry'.tr(),
                  variant: PdlButtonVariant.outline,
                  size: PdlButtonSize.sm,
                  onPressed: () => ref.invalidate(rideStoriesProvider(rideKey)),
                ),
              ),
            for (final (int i, (RideGroupDto, RideGroupStoryDto) card)
                in cards.indexed) ...<Widget>[
              if (i > 0) const SizedBox(height: PdlSpacing.cardTight),
              _StoryCard(
                rideKey: rideKey,
                ride: ride,
                group: card.$1,
                entry: card.$2,
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _StoryCard extends ConsumerWidget {
  const _StoryCard({
    required this.rideKey,
    required this.ride,
    required this.group,
    required this.entry,
  });

  final RideKey rideKey;
  final RideDto ride;
  final RideGroupDto group;
  final RideGroupStoryDto entry;

  Future<void> _edit(BuildContext context) async {
    // Pris avant l'`await` : la carte peut avoir disparu au retour.
    final ScaffoldMessengerState messenger = ScaffoldMessenger.of(context);
    final String saved = 'rides.story.saved'.tr();
    final bool done = await showRideStorySheet(
      context,
      rideKey: rideKey,
      group: group,
      story: entry.story,
    );
    if (!done) return;
    messenger.showSnackBar(
      SnackBar(content: Text(saved), behavior: SnackBarBehavior.floating),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final RideStoryDto? story = entry.story;
    final String? currentUserId = ref.watch(
      authProvider.select((AuthState s) => s.user?.id),
    );

    return PdlCard(
      key: keys.rideStory.card(group.id),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text(groupLabel(group.name), style: t.sectionTitle),
                    Text(
                      'rides.story.signups'.plural(group.countParticipants),
                      style: t.sub.copyWith(color: c.textDimmed),
                    ),
                  ],
                ),
              ),
              if (story != null && story.canReport)
                IconButton(
                  key: keys.rideStory.more(group.id),
                  icon: const Icon(PdlIcons.more),
                  tooltip: 'moderation.more'.tr(),
                  constraints: const BoxConstraints(
                    minWidth: PdlMetrics.tapTarget,
                    minHeight: PdlMetrics.tapTarget,
                  ),
                  onPressed: () => showModerationMenu(
                    context,
                    subject: ModerationSubject(
                      teamSlug: ride.team.slug,
                      type: ReportTargetType.member,
                      id: story.author.id,
                      teamName: ride.team.name,
                      memberName: story.author.displayName,
                      rideGroupId: group.id,
                    ),
                  ),
                ),
            ],
          ),
          if (story != null) ...<Widget>[
            const SizedBox(height: PdlSpacing.cardTight),
            RideStoryTexts(story: story),
            const SizedBox(height: PdlSpacing.cardTight),
            Row(
              children: <Widget>[
                PdlAvatar(
                  name: story.author.displayName,
                  imageUrl: story.author.avatarUrl,
                  size: 24,
                  isCurrentUser: story.author.id == currentUserId,
                ),
                const SizedBox(width: PdlSpacing.chipGap),
                Flexible(
                  child: Text(
                    (story.authorIsLeader
                            ? 'rides.story.byLeader'
                            : 'rides.story.byOrganizer')
                        .tr(
                          namedArgs: <String, String>{
                            'name': story.author.displayName,
                          },
                        ),
                    style: t.sub.copyWith(color: c.textDimmed),
                  ),
                ),
              ],
            ),
          ],
          if (entry.canEdit) ...<Widget>[
            const SizedBox(height: PdlSpacing.cardTight),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: PdlButton(
                key: keys.rideStory.edit(group.id),
                label: story == null
                    ? 'rides.story.add'.tr()
                    : 'rides.story.edit'.tr(),
                icon: PdlIcons.edit,
                variant: PdlButtonVariant.outline,
                size: PdlButtonSize.sm,
                wrapLabel: true,
                onPressed: () => _edit(context),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
