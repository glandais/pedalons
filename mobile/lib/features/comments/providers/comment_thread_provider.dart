import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';

import '../../../api/generated/export.dart';
import '../../../core/pagination/pagination.dart';
import '../data/comment_repository.dart';

/// Le fil de commentaires de premier niveau, paginé.
///
/// **`itemTotal` et non `total`** alimente le compteur : `total` compte les
/// réponses, `itemTotal` les commentaires racine, et c'est bien « 3
/// commentaires » qu'on annonce au-dessus de trois fils.
final commentThreadProvider = StateNotifierProvider.autoDispose
    .family<CommentThreadNotifier, PagedListState<CommentDto>, CommentTarget>((
      Ref ref,
      CommentTarget target,
    ) {
      return CommentThreadNotifier(
        ref.watch(commentRepositoryProvider),
        target,
      );
    });

/// Un commentaire envoyé depuis ce fil.
class _Sent {
  _Sent(this.comment);

  final CommentDto comment;

  /// Le fil a été relu depuis l'envoi.
  bool reread = false;
}

class CommentThreadNotifier extends PagedListNotifier<CommentDto> {
  CommentThreadNotifier(this._repository, this._target);

  final CommentRepository _repository;
  final CommentTarget _target;

  /// Réponses chargées à la demande, par identifiant de parent.
  ///
  /// Elles ne vivent pas dans la liste paginée : ce sont des enfants, pas des
  /// pages. Les y mêler ferait sauter la déduplication par `itemKey` et le
  /// compteur de pages.
  final Map<String, List<CommentDto>> _loadedReplies =
      <String, List<CommentDto>>{};

  /// Les envois, dans l'ordre. Jamais purgés quand leur page arrive : tout se
  /// déduit, et un retour à la page 0 doit les montrer de nouveau
  /// (docs/LEDGER_*.md MOB-302).
  final List<_Sent> _sent = <_Sent>[];

  @override
  Future<PageResult<CommentDto>> fetchPage(int page) async {
    final CommentListResponse response = await _repository.list(
      _target,
      page: page,
      size: pageSize,
      // Du plus ancien au plus récent, comme le site (règle RL5 des listes) :
      // une conversation se lit dans l'ordre. C'est le défaut du serveur,
      // demandé quand même pour ne pas en dépendre.
      sort: SortDirection.asc,
    );
    return PageResult<CommentDto>(
      items: response.items,
      total: response.itemTotal,
    );
  }

  @override
  Object? itemKey(CommentDto item) => item.id;

  /// Les réponses lues : celles embarquées dans la page, ou chargées ensuite.
  List<CommentDto> _readReplies(CommentDto comment) =>
      _loadedReplies[comment.id] ?? comment.replies;

  /// Les réponses lues, puis celles qu'on vient d'envoyer et que le fil n'a
  /// pas encore relues.
  List<CommentDto> repliesOf(CommentDto comment) {
    final List<CommentDto> read = _readReplies(comment);
    final Set<String> ids = <String>{for (final CommentDto r in read) r.id};
    return <CommentDto>[
      ...read,
      for (final _Sent s in _sent)
        if (s.comment.parentId == comment.id &&
            !s.reread &&
            !ids.contains(s.comment.id))
          s.comment,
    ];
  }

  /// Reste-t-il des réponses à demander ?
  ///
  /// La page embarque un aperçu ; `replyCount` dit le vrai total. L'écart est
  /// exactement ce qui justifie un appel `parentId`.
  bool hasMoreReplies(CommentDto comment) =>
      comment.replyCount > _readReplies(comment).length;

  /// Les commentaires racine envoyés dont la page n'est pas chargée, dans
  /// l'ordre d'envoi. Relu jusqu'au bout sans lui, le fil dit qu'il a été
  /// supprimé ailleurs.
  List<CommentDto> get awaitingPage {
    final Set<String> ids = <String>{
      for (final CommentDto c in state.items) c.id,
    };
    return <CommentDto>[
      for (final _Sent s in _sent)
        if (s.comment.parentId == null &&
            !ids.contains(s.comment.id) &&
            (state.hasMore || !s.reread))
          s.comment,
    ];
  }

  Future<void> loadReplies(CommentDto comment) async {
    if (!hasMoreReplies(comment)) return;
    final CommentListResponse response = await _repository.list(
      _target,
      parentId: comment.id,
      size: 100,
    );
    if (!mounted) return;
    _loadedReplies[comment.id] = response.items;
    // La liste ne change pas, mais son rendu si : on la republie à l'identique
    // pour que les abonnés relisent `repliesOf`.
    state = state.copyWith(items: List<CommentDto>.of(state.items));
  }

  /// Se termine dès que le serveur a le commentaire ; le fil se relit ensuite,
  /// et une relecture ratée ne le cache pas.
  Future<CommentDto> post({required String content, String? parentId}) async {
    final CommentDto created = await _repository.create(
      _target,
      content: content,
      parentId: parentId,
    );
    if (!mounted) return created;
    _sent.add(_Sent(created));
    state = state.copyWith(
      items: List<CommentDto>.of(state.items),
      // `total` compte ici les racines : une réponse n'y change rien.
      total: parentId == null && state.total != null
          ? state.total! + 1
          : state.total,
    );
    unawaited(_rereadAfterSend());
    return created;
  }

  /// Sur place, pas depuis la page 0 : une réponse sous un commentaire de la
  /// page 3 doit garder son parent à l'écran.
  Future<void> _rereadAfterSend() async {
    _loadedReplies.clear();
    if (!await reloadInPlace() || !mounted) return;
    for (final _Sent s in _sent) {
      s.reread = true;
    }
    state = state.copyWith(items: List<CommentDto>.of(state.items));
  }

  Future<void> remove(CommentDto comment) async {
    await _repository.delete(_target, comment.id);
    _sent.removeWhere(
      (_Sent s) =>
          s.comment.id == comment.id || s.comment.parentId == comment.id,
    );
    _loadedReplies.clear();
    await loadFirstPage(refreshing: true);
  }
}
