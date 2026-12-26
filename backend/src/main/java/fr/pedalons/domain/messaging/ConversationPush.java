package fr.pedalons.domain.messaging;

import fr.pedalons.domain.user.User;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

/**
 * Someone to push about a conversation in a few seconds, unless they read it first
 * (docs/LEDGER_*.md MSG-2). One row per person and conversation: the messages that follow widen it.
 * Written by {@code ConversationPushRepository} in SQL alone.
 */
@Getter
@Entity
@Table(
    name = "conversation_pushes",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_conversation_pushes",
            columnNames = {"conversation_id", "user_id"}),
    indexes = {
      @Index(name = "idx_conversation_pushes_due", columnList = "due_at"),
      @Index(name = "idx_conversation_pushes_user", columnList = "user_id")
    })
@NoArgsConstructor
public class ConversationPush {

  @Id private Long id;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "conversation_id", nullable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private Conversation conversation;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "user_id", nullable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private User user;

  /** Who wrote the last message waiting. */
  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "author_id", nullable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private User author;

  @Column(name = "from_seq", nullable = false)
  private long fromSeq;

  @Column(name = "to_seq", nullable = false)
  private long toSeq;

  /** The last message waiting answers one of theirs. */
  @Column(name = "reply", nullable = false)
  private boolean reply;

  @Column(name = "due_at", nullable = false)
  private Instant dueAt;
}
