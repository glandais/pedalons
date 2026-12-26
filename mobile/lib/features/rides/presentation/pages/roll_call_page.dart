import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/enum_colors.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../keys.dart';
import '../../domain/group_title.dart';
import '../../providers/ride_detail_provider.dart';
import '../../providers/roll_call_controller.dart';
import '../widgets/ride_message_sheet.dart';
import '../widgets/roll_call_banners.dart';

/// Ouvre le pointage d'un groupe, sans adresse : une app installée
/// revendiquerait celle d'une page du site.
Future<void> openRollCall(
  BuildContext context, {
  required RideDto ride,
  required String groupId,
  DateTime? now,
}) => Navigator.of(context, rootNavigator: true).push(
  MaterialPageRoute<void>(
    builder: (_) => RollCallPage(ride: ride, groupId: groupId, now: now),
  ),
);

/// Le pointage au départ d'un groupe (ledger `API-348`) : une ligne par
/// personne, toute la ligne se touche.
class RollCallPage extends ConsumerStatefulWidget {
  const RollCallPage({
    super.key,
    required this.ride,
    required this.groupId,
    this.now,
  });

  final RideDto ride;
  final String groupId;

  /// Un instant, pour les tests ; maintenant sinon.
  final DateTime? now;

  @override
  ConsumerState<RollCallPage> createState() => _RollCallPageState();
}

class _RollCallPageState extends ConsumerState<RollCallPage> {
  RideGroupDto get _group =>
      widget.ride.groups.firstWhere((RideGroupDto g) => g.id == widget.groupId);

  /// Les coches des autres se lisent au retour dans l'app.
  late final AppLifecycleListener _lifecycle;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(onResume: () => unawaited(_load()));
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(_load());
    });
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    super.dispose();
  }

  Future<void> _load() => ref
      .read(rollCallProvider.notifier)
      .load(widget.ride.team.slug, widget.ride.slug, widget.groupId);

  void _toggle(RollCallPersonDto person, bool present) {
    unawaited(HapticFeedback.lightImpact());
    unawaited(
      ref
          .read(rollCallProvider.notifier)
          .mark(
            teamSlug: widget.ride.team.slug,
            rideSlug: widget.ride.slug,
            groupId: widget.groupId,
            userId: person.user.id,
            present: present,
          ),
    );
  }

  /// Comme le menu de la sortie : qui peut la modifier, avant le départ, et
  /// s'il y a quelqu'un à qui écrire.
  bool get _canWrite {
    final RideDto ride = widget.ride;
    final DateTime? start = DateTime.tryParse(_group.startAt);
    return ride.permissions.canEdit &&
        !ride.deleted &&
        !ride.isCancelled &&
        _group.countParticipants > 0 &&
        start != null &&
        start.isAfter(widget.now ?? DateTime.now());
  }

  Future<void> _write() async {
    final int? count = await showRideMessageSheet(
      context,
      ride: widget.ride,
      groupId: widget.groupId,
    );
    if (count == null || !mounted) return;
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text('rides.message.sent'.plural(count))));
  }

  @override
  Widget build(BuildContext context) {
    final RollCallState state = ref.watch(rollCallProvider);
    final RollCallGroupState group = state.group(widget.groupId);
    final RollCallDto? list = group.list;

    return PdlScreenScaffold(
      onRefresh: _load,
      appBar: PdlAppBar(
        title: 'rides.rollCall.title'.tr(),
        onBack: () => Navigator.of(context).pop(),
        backKey: keys.rollCall.back,
        backSemanticLabel: 'common.back'.tr(),
      ),
      slivers: <Widget>[
        SliverToBoxAdapter(
          child: KeyedSubtree(
            key: keys.rollCall.page,
            child: _header(state, list),
          ),
        ),
        SliverToBoxAdapter(
          child: RollCallNotices(groupIds: <String>[widget.groupId]),
        ),
        if (group.loadError case final String error)
          SliverToBoxAdapter(child: _loadError(error)),
        if (list == null)
          if (group.loadError == null)
            const SliverToBoxAdapter(child: _Skeleton())
          else
            const SliverToBoxAdapter(child: SizedBox.shrink())
        else if (list.people.isEmpty)
          SliverToBoxAdapter(
            child: PdlEmptyState(
              key: keys.rollCall.empty,
              variant: PdlEmptyVariant.empty,
              title: 'rides.rollCall.empty'.tr(),
            ),
          )
        else
          SliverList.builder(
            itemCount: list.people.length,
            itemBuilder: (BuildContext context, int i) =>
                _row(state, list.people[i]),
          ),
        SliverToBoxAdapter(child: _footer()),
      ],
    );
  }

  Widget _header(RollCallState state, RollCallDto? list) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final DateTime? start = DateTime.tryParse(_group.startAt);
    final int total = list?.people.length ?? 0;
    final int present =
        list?.people
            .where((RollCallPersonDto p) => state.presentOf(widget.groupId, p))
            .length ??
        0;
    return Padding(
      padding: const EdgeInsets.all(PdlSpacing.section),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Text(groupLabel(_group.name), style: t.sectionTitle),
          if (start != null)
            Text(
              AppFormatters.formatRendezvous(start, widget.ride.timezone),
              style: t.sub.copyWith(color: c.textDimmed),
            ),
          if (list != null) ...<Widget>[
            const SizedBox(height: PdlSpacing.cardTight),
            Semantics(
              liveRegion: true,
              child: Column(
                key: keys.rollCall.count,
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  Text(
                    'rides.rollCall.count'.plural(
                      total,
                      namedArgs: <String, String>{'present': '$present'},
                    ),
                    style: t.screenTitle,
                  ),
                  Text(
                    'rides.rollCall.atStart'.tr(),
                    style: t.sub.copyWith(color: c.textDimmed),
                  ),
                ],
              ),
            ),
            const SizedBox(height: PdlSpacing.chipGap),
            PdlProgressBar(
              value: total == 0 ? 0 : present / total,
              color: c.primary,
            ),
          ],
        ],
      ),
    );
  }

  Widget _loadError(String message) => Padding(
    padding: const EdgeInsets.fromLTRB(
      PdlSpacing.section,
      0,
      PdlSpacing.section,
      PdlSpacing.section,
    ),
    child: PdlBanner(
      key: keys.rollCall.error,
      tone: PdlBannerTone.danger,
      message: message,
      action: PdlButton(
        key: keys.rollCall.retry,
        label: 'common.retry'.tr(),
        variant: PdlButtonVariant.text,
        size: PdlButtonSize.sm,
        onPressed: () => unawaited(_load()),
      ),
    ),
  );

  Widget _row(RollCallState state, RollCallPersonDto person) {
    final PdlColors c = context.pdl;
    final bool present = state.presentOf(widget.groupId, person);
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: PdlSpacing.section),
      child: MergeSemantics(
        child: Semantics(
          checked: present,
          child: PdlPersonRow(
            key: keys.rollCall.person(person.user.id),
            name: person.user.displayName,
            imageUrl: person.user.avatarUrl,
            // La ligne fait 60 px : de quoi la toucher avec des gants.
            avatarSize: 44,
            showDivider: true,
            wrapName: true,
            roleBadge: _group.leader?.id == person.user.id
                ? PdlBadge(
                    label: 'rides.rollCall.captain'.tr(),
                    tone: PdlDerivedTones.registered(c),
                  )
                : null,
            trailing: Icon(
              present ? PdlIcons.checkboxOn : PdlIcons.checkboxOff,
              size: 28,
              color: present ? c.primary : c.textDimmed,
            ),
            onTap: () => _toggle(person, !present),
          ),
        ),
      ),
    );
  }

  Widget _footer() {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final TextStyle note = t.xs.copyWith(color: c.textDimmed);
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.all(PdlSpacing.section),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          spacing: PdlSpacing.chipGap,
          children: <Widget>[
            Text('rides.rollCall.others'.tr(), style: note),
            Text('rides.rollCall.privacy'.tr(), style: note),
            if (_canWrite)
              PdlButton(
                key: keys.rollCall.write,
                label: 'rides.rollCall.write'.tr(),
                variant: PdlButtonVariant.outline,
                fullWidth: true,
                onPressed: () => unawaited(_write()),
              ),
          ],
        ),
      ),
    );
  }
}

class _Skeleton extends StatelessWidget {
  const _Skeleton();

  @override
  Widget build(BuildContext context) => const Padding(
    padding: EdgeInsets.symmetric(horizontal: PdlSpacing.section),
    child: Column(
      spacing: PdlSpacing.chipGap,
      children: <Widget>[
        PdlSkeleton(height: 60),
        PdlSkeleton(height: 60),
        PdlSkeleton(height: 60),
      ],
    ),
  );
}
