package fr.pedalons.domain.messaging;

import fr.pedalons.domain.user.User;
import fr.pedalons.enums.MessageKind;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import org.jspecify.annotations.Nullable;

/**
 * One message, its text encrypted ({@code MessageCipher}). Its id is given by the writer rather
 * than generated on insert: the id is part of what the encryption authenticates.
 *
 * <p>Only {@code MessageRepository} reads this table, and only for a {@code ReadableConversation}
 * (docs/LEDGER_*.md MSG-1): {@code ArchitectureTest} refuses any other class.
 */
@Getter
@Entity
@Table(
    name = "messages",
    uniqueConstraints = {
      @UniqueConstraint(
          name = "uk_messages_seq",
          columnNames = {"conversation_id", "seq"}),
      @UniqueConstraint(
          name = "uk_messages_client",
          columnNames = {"conversation_id", "author_id", "client_id"})
    },
    indexes = {
      @Index(name = "idx_messages_rev", columnList = "conversation_id, rev"),
      @Index(name = "idx_messages_author", columnList = "author_id"),
      @Index(name = "idx_messages_created", columnList = "created_at")
    })
@NoArgsConstructor
public class Message {

  @Id private Long id;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "conversation_id", nullable = false, updatable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private Conversation conversation;

  /** Its place in the conversation, without a gap. */
  @Column(name = "seq", nullable = false, updatable = false)
  private long seq;

  /** The number of its last change: what a client asks for since. */
  @Column(name = "rev", nullable = false)
  private long rev;

  /** Null for a line of the site itself. */
  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "author_id", updatable = false)
  private @Nullable User author;

  /** Drawn by the author's device: the same one sent twice is one message. */
  @Column(name = "client_id", nullable = false, updatable = false)
  private UUID clientId;

  @Enumerated(EnumType.STRING)
  @Column(name = "kind", nullable = false, updatable = false, length = 12)
  private MessageKind kind;

  /** Encrypted. Null once deleted: nothing is kept of the text. */
  @Column(name = "body")
  private byte @Nullable [] body;

  @Column(name = "reply_to_seq", updatable = false)
  private @Nullable Long replyToSeq;

  @Column(name = "edited_at")
  private @Nullable Instant editedAt;

  @Column(name = "deleted_at")
  private @Nullable Instant deletedAt;

  /** Set when enough distinct people reported it: its text is no longer handed out. */
  @Column(name = "moderation_hidden_at")
  private @Nullable Instant moderationHiddenAt;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  public Message(
      Long id,
      Conversation conversation,
      long seq,
      long rev,
      User author,
      UUID clientId,
      byte[] body,
      @Nullable Long replyToSeq,
      Instant now) {
    this.id = id;
    this.conversation = conversation;
    this.seq = seq;
    this.rev = rev;
    this.author = author;
    this.clientId = clientId;
    this.kind = MessageKind.TEXT;
    this.body = body;
    this.replyToSeq = replyToSeq;
    this.createdAt = now;
  }

  public void edit(byte[] body, long rev, Instant now) {
    this.body = body;
    this.rev = rev;
    this.editedAt = now;
  }

  /** Leaves an empty line in its place, so that every client learns of the deletion. */
  public void erase(long rev, Instant now) {
    this.body = null;
    this.rev = rev;
    this.deletedAt = now;
  }

  /** Hidden by reports, or shown again (null). */
  public void hide(@Nullable Instant since, long rev) {
    this.moderationHiddenAt = since;
    this.rev = rev;
  }

  public boolean isDeleted() {
    return deletedAt != null;
  }
}
