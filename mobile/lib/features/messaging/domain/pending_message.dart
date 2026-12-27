/// Où en est un message que le serveur n'a pas confirmé.
enum PendingStatus {
  /// En route.
  sending,

  /// Retenu par le réseau : il repart seul.
  waiting,

  /// Refusé, ou en attente depuis trop longtemps : à la personne de décider.
  failed,
}

/// Un message écrit ici, pas encore confirmé (ledger `MSG-2`).
class PendingMessage {
  const PendingMessage({
    required this.clientId,
    required this.conversationId,
    required this.text,
    required this.writtenAt,
    this.replyToSeq,
    this.status = PendingStatus.waiting,
    this.error,
  });

  /// Tiré une fois : renvoyé sous le même identifiant, c'est un seul message.
  final String clientId;
  final String conversationId;
  final String text;
  final DateTime writtenAt;
  final int? replyToSeq;
  final PendingStatus status;

  /// Le motif du refus, déjà traduit ; nul quand il a trop attendu.
  final String? error;

  PendingMessage to(PendingStatus status, {String? error, DateTime? at}) =>
      PendingMessage(
        clientId: clientId,
        conversationId: conversationId,
        text: text,
        writtenAt: at ?? writtenAt,
        replyToSeq: replyToSeq,
        status: status,
        error: error,
      );

  Map<String, Object?> toJson() => <String, Object?>{
    'clientId': clientId,
    'conversationId': conversationId,
    'text': text,
    'writtenAt': writtenAt.millisecondsSinceEpoch,
    'replyToSeq': replyToSeq,
    'failed': status == PendingStatus.failed,
    'error': error,
  };

  static PendingMessage? fromJson(Object? json) {
    if (json case {
      'clientId': final String clientId,
      'conversationId': final String conversationId,
      'text': final String text,
      'writtenAt': final int writtenAt,
    }) {
      return PendingMessage(
        clientId: clientId,
        conversationId: conversationId,
        text: text,
        writtenAt: DateTime.fromMillisecondsSinceEpoch(writtenAt),
        replyToSeq: json['replyToSeq'] as int?,
        status: json['failed'] == true
            ? PendingStatus.failed
            : PendingStatus.waiting,
        error: json['error'] as String?,
      );
    }
    return null;
  }
}
