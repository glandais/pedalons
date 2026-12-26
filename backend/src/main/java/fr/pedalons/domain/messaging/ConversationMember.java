package fr.pedalons.domain.messaging;

import fr.pedalons.domain.user.User;
import fr.pedalons.enums.ConversationMembership;
import fr.pedalons.enums.ConversationNotifyLevel;
import fr.pedalons.infrastructure.hibernate.Tsid;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import org.jspecify.annotations.Nullable;

/**
 * What one person has in one conversation: how far they read, what they want pushed.
 *
 * <p>A right to read only where the conversation's policy is {@code MEMBERS} or {@code DOMAIN}, and
 * then through {@link #membership}. Everywhere else it is a bookmark, written the first time the
 * person opens the conversation, and stays behind when they lose access: never read it as a right.
 */
@Getter
@Entity
@Table(
    name = "conversation_members",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_conversation_members",
            columnNames = {"conversation_id", "user_id"}),
    indexes = @Index(name = "idx_conversation_members_user", columnList = "user_id"))
@NoArgsConstructor
public class ConversationMember {

  @Id @Tsid private Long id;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "conversation_id", nullable = false, updatable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private Conversation conversation;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "user_id", nullable = false, updatable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private User user;

  /** Null where the audience is computed. */
  @Enumerated(EnumType.STRING)
  @Column(name = "membership", length = 12)
  private @Nullable ConversationMembership membership;

  /** Written by {@code ConversationMemberRepository.advanceLastRead} alone: it never goes back. */
  @Column(name = "last_read_seq", nullable = false, updatable = false)
  private long lastReadSeq = 0;

  /** The first message this person may read, where {@link #membership} is what lets them in. */
  @Column(name = "visible_from_seq", nullable = false)
  private long visibleFromSeq = 1;

  /** Null: the default of the kind of conversation. */
  @Enumerated(EnumType.STRING)
  @Column(name = "notify_level", length = 10)
  private @Nullable ConversationNotifyLevel notifyLevel;

  @Column(name = "muted_until")
  private @Nullable Instant mutedUntil;

  public ConversationMember(
      Conversation conversation,
      User user,
      ConversationMembership membership,
      long visibleFromSeq) {
    this.conversation = conversation;
    this.user = user;
    this.membership = membership;
    this.visibleFromSeq = visibleFromSeq;
  }

  /** What this person wants pushed; null gives the default of the kind of conversation back. */
  public void changeNotifications(
      @Nullable ConversationNotifyLevel notifyLevel, @Nullable Instant mutedUntil) {
    this.notifyLevel = notifyLevel;
    this.mutedUntil = mutedUntil;
  }

  public void changeMembership(ConversationMembership membership) {
    this.membership = membership;
  }
}
