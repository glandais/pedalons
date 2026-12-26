package fr.pedalons.repository.messaging;

import fr.pedalons.domain.messaging.ConversationMember;
import fr.pedalons.service.messaging.ReadableConversation;
import io.hypersistence.tsid.TSID;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Optional;

/** What each person has in a conversation: see {@link ConversationMember}. */
@ApplicationScoped
public class ConversationMemberRepository implements PanacheRepository<ConversationMember> {

  public Optional<ConversationMember> findByConversationAndUser(Long conversationId, Long userId) {
    return find("conversation.id = ?1 and user.id = ?2", conversationId, userId)
        .firstResultOptional();
  }

  /**
   * Moves this person's reading mark to {@code seq}, never backwards (two devices read at once) and
   * never past the last message. Creates the bookmark the first time.
   */
  public void advanceLastRead(ReadableConversation conversation, Long userId, long seq) {
    getEntityManager()
        .createNativeStatement(
            """
            insert into conversation_members
              (id, conversation_id, user_id, last_read_seq, visible_from_seq)
            select :id, c.id, :userId, least(:seq, c.last_seq), 1
            from conversations c where c.id = :conversationId
            on conflict (conversation_id, user_id) do update
              set last_read_seq =
                greatest(conversation_members.last_read_seq, excluded.last_read_seq)
            """)
        .setParameter("id", TSID.Factory.getTsid().toLong())
        .setParameter("conversationId", conversation.id())
        .setParameter("userId", userId)
        .setParameter("seq", seq)
        .execute();
  }
}
