import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../config/paths.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_icons.dart';
import '../../../../config/router.dart';
import '../../../auth/providers/auth_provider.dart';
import '../../../teams/providers/team_access_probe.dart';
import '../../providers/gps_connect_origin_provider.dart';
import '../widgets/authorized_applications_section.dart';
import '../widgets/connected_services_section.dart';
import '../widgets/paired_devices_section.dart';
import '../widgets/profile_subpage.dart';

/// Appareils et services : les comptes GPS connectés (Hammerhead, Garmin
/// Connect, Wahoo), les compteurs appairés par code (Karoo, Garmin), et le
/// chemin pour en appairer un.
class ProfileDevicesPage extends ConsumerStatefulWidget {
  const ProfileDevicesPage({
    super.key,
    this.gpsError,
    this.fromAuthorization = false,
  });

  /// `gps_error` du retour d'autorisation d'un service GPS, s'il a échoué
  /// (`GpsOAuthReturn`).
  final String? gpsError;

  /// Ouverte par le retour d'autorisation d'un service GPS, abouti ou non.
  final bool fromAuthorization;

  @override
  ConsumerState<ProfileDevicesPage> createState() => _ProfileDevicesPageState();
}

class _ProfileDevicesPageState extends ConsumerState<ProfileDevicesPage> {
  /// La fiche d'où « Connecter un compteur » a ouvert la page, s'il y en a une :
  /// le retour y ramène (ledger `MOB-203`), y compris après une autorisation.
  String? _returnTo;

  @override
  void initState() {
    super.initState();
    final kept = ref.read(gpsConnectOriginProvider);
    if (kept != null) {
      if (kept.authorizing == widget.fromAuthorization) {
        _returnTo = kept.location;
      }
      // Pas pendant la construction : Riverpod refuse d'y écrire.
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) ref.read(gpsConnectOriginProvider.notifier).clear();
      });
    }
  }

  void _rememberForAuthorization() {
    final String? target = _returnTo;
    if (target == null) return;
    ref.read(gpsConnectOriginProvider.notifier).authorizing(target);
  }

  void _leave() {
    final String? target = _returnTo;
    if (target == null) {
      leaveProfileSubpage(context);
      return;
    }
    _returnTo = null;
    // Une autorisation lancée puis abandonnée n'a plus rien à ramener.
    ref.read(gpsConnectOriginProvider.notifier).clear();
    unawaited(
      openWithTeamAwareHierarchy(
        GoRouter.of(context),
        target,
        teamAccess: ref.read(teamAccessProbeProvider),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: _returnTo == null,
      onPopInvokedWithResult: (bool didPop, Object? _) {
        if (!didPop) _leave();
      },
      child: _page(context),
    );
  }

  Widget _page(BuildContext context) {
    return ProfileSubpage(
      onBack: _leave,
      title: 'profile.nav.devices'.tr(),
      // Trois sources : les services que le serveur propose, les comptes
      // connectés (portés par l'utilisateur) et les appareils appairés. Un
      // compteur appairé à l'instant n'apparaît que si on relit la dernière.
      onRefresh: () async {
        ref.invalidate(availableGpsProvider);
        ref.invalidate(pairedDevicesProvider);
        ref.invalidate(authorizedApplicationsProvider);
        try {
          await Future.wait(<Future<void>>[
            refreshCurrentUser(ref),
            ref.read(availableGpsProvider.future),
            ref.read(pairedDevicesProvider.future),
            ref.read(authorizedApplicationsProvider.future),
          ]);
        } catch (_) {
          // L'échec se rend par l'état d'erreur de chaque carte.
        }
      },
      slivers: <Widget>[
        SliverToBoxAdapter(
          child: ProfileSection(
            title: 'profile.gps.title'.tr(),
            child: GpsServicesCard(
              returnError: widget.gpsError,
              onAuthorizing: _rememberForAuthorization,
            ),
          ),
        ),
        SliverToBoxAdapter(
          child: ProfileSection(
            title: 'profile.devices.title'.tr(),
            child: const PairedDevicesCard(),
          ),
        ),
        SliverToBoxAdapter(
          child: ProfileSection(
            title: 'profile.authorizedApps.title'.tr(),
            child: const AuthorizedApplicationsCard(),
          ),
        ),
        SliverToBoxAdapter(
          child: ProfileSection(
            title: 'profile.devices.howToPairTitle'.tr(),
            child: PdlCard(
              padding: PdlCardPadding.none,
              child: PdlSettingRow(
                icon: PdlIcons.devices,
                title: 'profile.devices.howToPair'.tr(),
                subtitle: 'profile.devices.hint'.tr(),
                onTap: () => context.push(Paths.apps()),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
