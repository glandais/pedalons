import 'package:easy_localization/easy_localization.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../api/generated/export.dart';
import '../../../../core/pdl/pdl.dart';
import '../../../../core/theme/pdl_colors.dart';
import '../../../../core/theme/pdl_tokens.dart';
import '../../../../core/theme/pdl_typography.dart';
import '../../../../core/utils/api_error_handler.dart';
import '../../../../core/utils/unsaved_forms.dart';
import '../../../../keys.dart';
import '../../../profile/presentation/widgets/confirm_sheet.dart';
import '../../data/ride_repository.dart';
import '../../domain/group_title.dart';
import '../../domain/ride_stories.dart';
import '../../providers/ride_changes.dart';
import '../../providers/ride_detail_provider.dart';
import '../../providers/ride_stories_provider.dart';

/// Les deux textes tels qu'ils sont enregistrés : du texte brut, jamais du
/// Markdown.
class RideStoryTexts extends StatelessWidget {
  const RideStoryTexts({super.key, required this.story});

  final RideStoryDto story;

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final String? turnout = story.turnout;
    final String? text = story.text;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        if (turnout != null) ...<Widget>[
          Text(
            'rides.story.turnout'.tr(),
            style: t.xs.copyWith(color: c.textDimmed),
          ),
          Text(turnout, style: t.body),
        ],
        if (turnout != null && text != null)
          const SizedBox(height: PdlSpacing.chipGap),
        if (text != null) Text(text, style: t.body),
      ],
    );
  }
}

/// Ouvre l'écriture du texte d'un groupe (ledger `API-347`). `true` une fois
/// enregistré.
Future<bool> showRideStorySheet(
  BuildContext context, {
  required RideKey rideKey,
  required RideGroupDto group,
  RideStoryDto? story,
}) async {
  final bool? saved = await PdlSheet.show<bool>(
    context: context,
    // Un glissement fermerait sans passer par la question de l'abandon.
    enableDrag: false,
    builder: (BuildContext _) =>
        _RideStorySheet(rideKey: rideKey, group: group, story: story),
  );
  return saved ?? false;
}

/// « Personnes présentes », le texte, Enregistrer.
///
/// La saisie survit à tous les échecs. Un texte enregistré entre-temps par une
/// autre personne s'affiche au-dessus d'elle, et l'enregistrement suivant le
/// remplace.
class _RideStorySheet extends ConsumerStatefulWidget {
  const _RideStorySheet({
    required this.rideKey,
    required this.group,
    this.story,
  });

  /// La clé de la page, pas le slug de la sortie : sous une ancienne adresse,
  /// c'est elle que la section observe.
  final RideKey rideKey;
  final RideGroupDto group;

  /// Le texte à l'écran à l'ouverture.
  final RideStoryDto? story;

  @override
  ConsumerState<_RideStorySheet> createState() => _RideStorySheetState();
}

class _RideStorySheetState extends ConsumerState<_RideStorySheet>
    with UnsavedFormGuard<_RideStorySheet> {
  late final String _initialTurnout = widget.story?.turnout ?? '';
  late final String _initialText = widget.story?.text ?? '';
  late final TextEditingController _turnout = TextEditingController(
    text: _initialTurnout,
  );
  late final TextEditingController _text = TextEditingController(
    text: _initialText,
  );

  /// La version que le prochain enregistrement remplace : celle qui a été
  /// vue, jamais celle d'une relecture en arrière-plan.
  late int? _version = widget.story?.version;

  /// Le texte relu après un conflit, `null` s'il a été vidé entre-temps ;
  /// [_reread] dit s'il a été relu.
  RideStoryDto? _current;
  bool _reread = false;

  /// Après un conflit, enregistrer la saisie telle qu'elle a été ouverte est
  /// de nouveau un changement.
  bool _conflicted = false;

  final GlobalKey _errorAnchor = GlobalKey();
  final GlobalKey _savedAnchor = GlobalKey();

  bool _saving = false;
  bool _reading = false;
  bool _done = false;
  String? _error;
  String? _errorCode;

  /// Comme le serveur compare : enregistrer un texte inchangé ne ferait qu'en
  /// prendre la signature.
  bool get _dirty =>
      !_done &&
      (_turnout.text.trim() != _initialTurnout.trim() ||
          _text.text.trim() != _initialText.trim());

  @override
  bool get hasUnsavedChanges => _dirty;

  @override
  bool get isFormBusy => _saving;

  @override
  Future<bool> askDiscard() => confirmDestructive(
    context,
    title: 'rides.editor.discardTitle'.tr(),
    message: 'rides.editor.discardMessage'.tr(),
    confirmLabel: 'rides.editor.discardConfirm'.tr(),
  );

  bool get _tooLong =>
      _turnout.text.length > kRideStoryTurnoutMaxLength ||
      _text.text.length > kRideStoryTextMaxLength;

  /// Rien à écrire et aucun texte à effacer.
  bool get _nothing =>
      _version == null &&
      _turnout.text.trim().isEmpty &&
      _text.text.trim().isEmpty;

  bool get _canSave => !_tooLong && !_nothing && (_dirty || _conflicted);

  RideKey get _rideKey => widget.rideKey;

  /// Le bandeau et le texte relu sont aux deux bouts du corps, que la feuille
  /// ne montre pas en entier sur un téléphone : y défiler une fois posés.
  void _reveal(GlobalKey anchor) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final BuildContext? target = anchor.currentContext;
      if (target != null) Scrollable.ensureVisible(target);
    });
    WidgetsBinding.instance.ensureVisualUpdate();
  }

  @override
  void dispose() {
    _turnout.dispose();
    _text.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_saving || !_canSave) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    String? sent(TextEditingController c) =>
        c.text.trim().isEmpty ? null : c.text;
    try {
      final RideGroupStoryDto entry = await ref
          .read(rideRepositoryProvider)
          .saveStory(
            _rideKey.teamSlug,
            _rideKey.rideSlug,
            widget.group.id,
            turnout: sent(_turnout),
            text: sent(_text),
            expectedVersion: _version,
          );
      if (!mounted) return;
      final stories = rideStoriesProvider(_rideKey);
      ref.read(stories.notifier).put(entry);
      ref.invalidate(stories);
      _done = true;
      Navigator.of(context).pop(true);
    } catch (error, stackTrace) {
      if (!mounted) return;
      final ApiError resolved = resolveApiError(error, stackTrace);
      // La fiche derrière la feuille n'est plus à jour : la relire.
      if (resolved.code == 'RIDE_STORY_CLOSED') {
        notifyRideChanged(ref, rideKey: _rideKey);
      }
      setState(() {
        _saving = false;
        _error = resolved.message;
        _errorCode = resolved.code;
        if (resolved.code == 'RIDE_STORY_CONFLICT') _conflicted = true;
      });
      _reveal(_errorAnchor);
    }
  }

  Future<void> _showSaved() async {
    setState(() => _reading = true);
    try {
      final RideStoriesResponse fresh = await ref
          .read(rideRepositoryProvider)
          .getStories(_rideKey.teamSlug, _rideKey.rideSlug);
      if (!mounted) return;
      ref.invalidate(rideStoriesProvider(_rideKey));
      RideStoryDto? current;
      for (final RideGroupStoryDto g in fresh.groups) {
        if (g.groupId == widget.group.id) current = g.story;
      }
      setState(() {
        _reading = false;
        _current = current;
        _reread = true;
        _version = current?.version;
        _error = null;
        _errorCode = null;
      });
      _reveal(_savedAnchor);
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _reading = false;
        _error = 'rides.story.loadError'.tr();
      });
      _reveal(_errorAnchor);
    }
  }

  Future<void> _leave() async {
    if (_saving) return;
    final NavigatorState navigator = Navigator.of(context);
    if (await confirmDiscard() && mounted) {
      _done = true;
      navigator.pop(false);
    }
  }

  Widget _field({
    required Key key,
    required TextEditingController controller,
    required String label,
    required String hint,
    required int max,
    required int minLines,
    required int maxLines,
  }) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final int length = controller.text.length;
    final bool tooLong = length > max;
    OutlineInputBorder border(Color color, [double width = 1]) =>
        OutlineInputBorder(
          borderRadius: PdlRadii.mdAll,
          borderSide: BorderSide(color: color, width: width),
        );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        // Au-dessus du champ, pas en étiquette : la question doit se lire en
        // entier, même en texte agrandi.
        Text(label, style: t.sub),
        const SizedBox(height: 2),
        Text(hint, style: t.xs.copyWith(color: c.textDimmed)),
        const SizedBox(height: PdlSpacing.chipGap),
        Semantics(
          label: label,
          child: TextField(
            key: key,
            controller: controller,
            onChanged: (_) => setState(() {}),
            minLines: minLines,
            maxLines: maxLines,
            enabled: !_saving,
            textCapitalization: TextCapitalization.sentences,
            style: t.body,
            decoration: InputDecoration(
              filled: true,
              fillColor: c.surfaceAlt,
              border: border(c.border),
              enabledBorder: border(tooLong ? c.danger : c.border),
              focusedBorder: border(tooLong ? c.danger : c.primary, 2),
            ),
          ),
        ),
        const SizedBox(height: 6),
        Text(
          '$length / $max',
          textAlign: TextAlign.end,
          style: t.xs.copyWith(color: tooLong ? c.dangerOnSoft : c.textDimmed),
        ),
      ],
    );
  }

  /// Le texte enregistré par une autre personne, au-dessus de la saisie.
  Widget _savedCard(RideStoryDto? story) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    return PdlCard(
      key: keys.rideStory.saved,
      flat: true,
      padding: PdlCardPadding.tight,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Text('rides.story.savedTitle'.tr(), style: t.sectionTitle),
          const SizedBox(height: PdlSpacing.chipGap),
          if (story == null)
            Text('rides.story.savedEmptied'.tr(), style: t.body)
          else ...<Widget>[
            RideStoryTexts(story: story),
            const SizedBox(height: PdlSpacing.chipGap),
            Text(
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
          ],
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final PdlColors c = context.pdl;
    final PdlTypography t = context.pdlText;
    final RideStoryDto? current = _current;

    // Retour et appui à côté : une saisie se confirme avant de se perdre, et
    // rien ne ferme pendant l'envoi.
    return PopScope(
      canPop: !_saving && !_dirty,
      onPopInvokedWithResult: (bool didPop, Object? _) {
        if (!didPop) _leave();
      },
      child: PdlSheet(
        title: '${'rides.story.title'.tr()} · ${groupLabel(widget.group.name)}',
        headerAction: PdlButton(
          key: keys.rideStory.cancel,
          label: 'common.cancel'.tr(),
          variant: PdlButtonVariant.text,
          size: PdlButtonSize.sm,
          enabled: !_saving,
          onPressed: _leave,
        ),
        // La feuille ne se glisse pas : pas de poignée.
        showHandle: false,
        body: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: PdlSpacing.section),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              if (_reread) ...<Widget>[
                KeyedSubtree(key: _savedAnchor, child: _savedCard(current)),
                const SizedBox(height: PdlSpacing.cardTight),
              ],
              _field(
                key: keys.rideStory.turnout,
                controller: _turnout,
                label: 'rides.story.turnout'.tr(),
                hint: 'rides.story.turnoutHint'.plural(
                  widget.group.countParticipants,
                ),
                max: kRideStoryTurnoutMaxLength,
                minLines: 1,
                maxLines: 3,
              ),
              const SizedBox(height: PdlSpacing.cardTight),
              _field(
                key: keys.rideStory.text,
                controller: _text,
                label: 'rides.story.text'.tr(),
                hint: 'rides.story.textHint'.tr(),
                max: kRideStoryTextMaxLength,
                minLines: 4,
                maxLines: 10,
              ),
              const SizedBox(height: PdlSpacing.cardTight),
              Text(
                'rides.story.optional'.tr(),
                style: t.sub.copyWith(color: c.textDimmed),
              ),
              if (_error != null) ...<Widget>[
                const SizedBox(height: PdlSpacing.cardTight),
                KeyedSubtree(
                  key: _errorAnchor,
                  child: PdlBanner(
                    key: keys.rideStory.error,
                    tone: _errorCode?.startsWith('RIDE_STORY_') ?? false
                        ? PdlBannerTone.warn
                        : PdlBannerTone.danger,
                    message: _error!,
                    action: _errorCode == 'RIDE_STORY_CONFLICT'
                        ? PdlButton(
                            key: keys.rideStory.showSaved,
                            label: 'rides.story.showSaved'.tr(),
                            variant: PdlButtonVariant.outline,
                            size: PdlButtonSize.sm,
                            wrapLabel: true,
                            loading: _reading,
                            onPressed: _showSaved,
                          )
                        : null,
                  ),
                ),
              ],
            ],
          ),
        ),
        footer: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(
              PdlSpacing.section,
              PdlSpacing.chipGap,
              PdlSpacing.section,
              PdlSpacing.chipGap,
            ),
            child: PdlButton(
              key: keys.rideStory.save,
              label: 'rides.editor.save'.tr(),
              loading: _saving,
              enabled: _canSave,
              fullWidth: true,
              onPressed: _save,
            ),
          ),
        ),
      ),
    );
  }
}
