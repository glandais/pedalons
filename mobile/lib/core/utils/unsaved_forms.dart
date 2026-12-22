import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Un formulaire dont la saisie se perdrait si l'écran était remplacé.
abstract interface class UnsavedForm {
  /// La saisie diffère de ce qui est enregistré.
  bool get hasUnsavedChanges;

  /// Une écriture est en cours, dont l'issue dira si la saisie est encore en
  /// jeu. Faux dès qu'elle a réussi.
  bool get isFormBusy;

  /// « Abandonner les modifications ? » — vrai pour abandonner. Une question
  /// déjà ouverte est partagée, jamais doublée.
  Future<bool> confirmDiscard();
}

/// Les formulaires montés, interrogés avant qu'un lien ou une notification ne
/// remplace la pile (docs/LEDGER_*.md MOB-294) : `GoRouter.go` démonte un
/// éditeur sans consulter son `PopScope`.
///
/// Pas `onExit` sur les routes : il se déclenche aussi au `pop` d'un
/// enregistrement réussi, et n'arrête ni le `popUntil` ni les `push`
/// d'`openWithHierarchy`.
class UnsavedForms {
  final List<UnsavedForm> _forms = <UnsavedForm>[];

  void register(UnsavedForm form) => _forms.add(form);

  void unregister(UnsavedForm form) => _forms.remove(form);

  bool get _busy => _forms.any((UnsavedForm f) => f.isFormBusy);

  UnsavedForm? get _lastUnsaved {
    for (final UnsavedForm form in _forms.reversed) {
      if (form.hasUnsavedChanges) return form;
    }
    return null;
  }

  /// Rien à protéger ni à attendre : la pile se remplace tout de suite.
  bool get isClear => !_busy && _lastUnsaved == null;

  /// Se termine quand plus aucun enregistrement n'est en cours, une image
  /// attendue entre deux regards. Synchrone s'il n'y en a pas.
  Future<void> whenIdle() async {
    while (_busy) {
      await WidgetsBinding.instance.endOfFrame;
    }
  }

  /// La pile peut-elle être remplacée ? Attend la fin d'un enregistrement —
  /// réussi, il n'y a plus rien à demander ; échoué, la saisie est toujours là
  /// — puis pose la question du dernier formulaire modifié. Une seule question
  /// vaut pour tous ceux de la pile.
  Future<bool> mayLeave() async {
    while (true) {
      await whenIdle();
      final UnsavedForm? form = _lastUnsaved;
      if (form == null) return true;
      if (await form.confirmDiscard()) return true;
      // Refusé — sauf si le formulaire a été enregistré ou fermé entre-temps :
      // la réponse ne protège plus rien.
      if (_forms.contains(form) && form.hasUnsavedChanges) return false;
    }
  }
}

final unsavedFormsProvider = Provider<UnsavedForms>((ref) => UnsavedForms());

/// À prendre par **tout éditeur** qui a un `_dirty` : l'inscrit auprès de
/// [unsavedFormsProvider] le temps de sa vie
/// (`test/core/utils/unsaved_forms_test.dart` échoue pour celui qui l'oublie).
///
/// L'éditeur pose sa question par [confirmDiscard], jamais directement par
/// [askDiscard] : c'est ce qui évite deux feuilles quand un lien arrive pendant
/// que celle du bouton retour est ouverte.
mixin UnsavedFormGuard<T extends ConsumerStatefulWidget> on ConsumerState<T>
    implements UnsavedForm {
  // Gardé : `ref` ne se lit plus dans `dispose`.
  late final UnsavedForms _registry;
  Future<bool>? _question;

  /// Ouvre la feuille de confirmation de cet éditeur.
  @protected
  Future<bool> askDiscard();

  @override
  Future<bool> confirmDiscard() =>
      _question ??= askDiscard().whenComplete(() => _question = null);

  @override
  void initState() {
    super.initState();
    _registry = ref.read(unsavedFormsProvider)..register(this);
  }

  @override
  void dispose() {
    _registry.unregister(this);
    super.dispose();
  }
}
