package fr.pedalons.service.messaging;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.common.exception.InternalException;
import fr.pedalons.common.exception.TooManyRequestsException;
import fr.pedalons.domain.messaging.Conversation;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.ConversationMembership;
import fr.pedalons.enums.ConversationReadPolicy;
import fr.pedalons.enums.ConversationState;
import fr.pedalons.enums.ConversationWritePolicy;
import fr.pedalons.enums.MessageMask;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.security.MessageCipher;
import fr.pedalons.service.messaging.MessageService.Changes;
import fr.pedalons.service.messaging.MessageService.MessageView;
import fr.pedalons.service.messaging.MessageService.Page;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.AsCaller;
import fr.pedalons.util.AsCaller.Caller;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import fr.pedalons.util.TransactionRace;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Sending, correcting, keeping up (docs/LEDGER_*.md MSG-1). Who may: MessagingAccessMatrixTest. */
@QuarkusTest
class MessageServiceTest extends AbstractBaseTest {

  @Inject MessageService messageService;
  @Inject MessagingTestData messaging;
  @Inject MessageCipher cipher;
  @Inject EntityManager em;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject TransactionRace race;
  @Inject AsCaller asCaller;

  private Domain domain;
  private Team team;
  private User lea;
  private User tom;
  private Conversation conversation;
  private Long id;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    lea = dataService.createUser("lea@example.com", "Léa");
    team = dataService.createTeam(lea, "Team", "team", Visibility.PUBLIC);
    dataService.enableMessaging(team);
    tom = dataService.createUser("tom@example.com", "Tom");
    dataService.addUserToTeam(tom, team, TeamRole.MEMBER);
    conversation =
        messaging.save(
            Conversation.ofTeam(
                team,
                "Général",
                ConversationReadPolicy.TEAM,
                ConversationWritePolicy.READERS,
                true));
    id = conversation.getId();
  }

  private <T> T as(User user, Callable<T> body) {
    return asCaller.call(Caller.of(domain, user), body);
  }

  private MessageView send(User user, String text) {
    return as(user, () -> messageService.send(id, UUID.randomUUID(), text, null));
  }

  private Changes changes(User user, long since) {
    return as(user, () -> messageService.changesSince(id, since));
  }

  private static List<String> texts(List<MessageView> messages) {
    return messages.stream().map(MessageView::text).toList();
  }

  @Test
  void messagesAreNumberedWithoutAGap_andReadByTheOthers() {
    send(lea, "  Départ 8 h  ");
    send(tom, "J'y serai");

    Page page = as(tom, () -> messageService.page(id, null));
    assertEquals(List.of("J'y serai", "Départ 8 h"), texts(page.messages()));
    assertEquals(List.of(2L, 1L), page.messages().stream().map(MessageView::seq).toList());
    assertEquals(2, page.rev());
    assertEquals(2, page.lastSeq());
    assertEquals(
        List.of("Départ 8 h"), texts(as(tom, () -> messageService.page(id, 2L)).messages()));
  }

  @Test
  void theTextIsNotReadableInTheDatabase() {
    MessageView sent = send(lea, "Code du portail 1234");
    byte[] stored = messaging.storedBody(sent.id());
    assertFalse(new String(stored, StandardCharsets.ISO_8859_1).contains("1234"));
    assertEquals("Code du portail 1234", cipher.decrypt(stored, id, sent.id()));
  }

  /** A row moved by hand to another conversation does not hand its text to the readers there. */
  @Test
  void aTextPutInAnotherMessage_doesNotOpen() {
    MessageView sent = send(lea, "Secret");
    MessageView other = send(lea, "Banal");
    messaging.setStoredBody(other.id(), messaging.storedBody(sent.id()));
    assertThrows(InternalException.class, () -> changes(tom, 0));
  }

  @Test
  void theSameMessageSentTwice_isOneMessage() {
    UUID clientId = UUID.randomUUID();
    MessageView first = as(lea, () -> messageService.send(id, clientId, "Une fois", null));
    MessageView again = as(lea, () -> messageService.send(id, clientId, "Une fois", null));
    assertEquals(first.id(), again.id());
    assertEquals(first.rev(), again.rev());
    assertEquals(1, messaging.countMessages(conversation));

    // The id is the device's, not the conversation's: someone else may draw the same.
    MessageView tomSent = as(tom, () -> messageService.send(id, clientId, "Autre", null));
    assertEquals(2, tomSent.seq());
  }

  @Test
  void aRetryAfterADoubleTap_waitsForTheFirst() throws Exception {
    UUID clientId = UUID.randomUUID();
    race.run(
        domain,
        lea,
        () -> messageService.send(id, clientId, "Double appui", null),
        lea,
        () -> messageService.send(id, clientId, "Double appui", null));
    assertEquals(1, messaging.countMessages(conversation));
    assertEquals(1, changes(tom, 0).lastSeq());
  }

  /**
   * The order of the numbers is the order they become visible in. Tom's message waits for Léa's to
   * commit: were it to pass, a reader could be at rev 2 before rev 1 exists, and never ask for it.
   */
  @Test
  void twoMessagesAtTheSameInstant_areSerialised() throws Exception {
    race.run(
        domain,
        lea,
        () -> messageService.send(id, UUID.randomUUID(), "Première", null),
        tom,
        () -> messageService.send(id, UUID.randomUUID(), "Seconde", null));
    Changes changes = changes(tom, 0);
    assertEquals(List.of("Première", "Seconde"), texts(changes.messages()));
    assertEquals(List.of(1L, 2L), changes.messages().stream().map(MessageView::rev).toList());
  }

  /** Locked between the access check and the write: the message must not get in. */
  @Test
  void aMessageRacingTheClosingOfTheConversation_isRefused() {
    assertThrows(
        ForbiddenException.class,
        () ->
            race.run(
                domain,
                lea,
                () ->
                    em.createNativeStatement(
                            "update conversations set state = 'LOCKED' where id = :id")
                        .setParameter("id", id)
                        .execute(),
                tom,
                () -> messageService.send(id, UUID.randomUUID(), "Trop tard", null)));
    assertEquals(0, messaging.countMessages(conversation));
  }

  @Test
  void changesSince_givesMessagesCorrectionsAndDeletions() {
    MessageView first = send(lea, "Départ 8 h");
    send(lea, "Pique-nique ?");
    MessageView third = send(tom, "Oui");
    long rev = changes(tom, 0).rev();
    assertEquals(3, rev);
    assertTrue(changes(tom, rev).messages().isEmpty());

    as(lea, () -> messageService.edit(id, first.id(), "Départ 9 h"));
    as(
        tom,
        () -> {
          messageService.delete(id, third.id());
          return null;
        });

    Changes changes = changes(tom, rev);
    assertFalse(changes.reset());
    assertEquals(5, changes.rev());
    assertEquals(3, changes.lastSeq());
    assertEquals(List.of(1L, 3L), changes.messages().stream().map(MessageView::seq).toList());
    assertEquals("Départ 9 h", changes.messages().getFirst().text());
    assertNotNull(changes.messages().getFirst().editedAt());
    assertNull(changes.messages().getLast().text());
    assertTrue(changes.messages().getLast().mask() == MessageMask.DELETED);
    assertNull(messaging.storedBody(third.id()), "a deleted text is still in the database");
  }

  @Test
  void deletingTwice_changesNothingTheSecondTime() {
    MessageView sent = send(lea, "Oups");
    for (int i = 0; i < 2; i++) {
      as(
          lea,
          () -> {
            messageService.delete(id, sent.id());
            return null;
          });
    }
    assertEquals(2, changes(lea, 0).rev());
    assertThrows(
        ForbiddenException.class, () -> as(lea, () -> messageService.edit(id, sent.id(), "Non")));
  }

  @Test
  void aClientTooFarBehindOrAhead_startsAgain() {
    for (int i = 0; i <= MessageService.MAX_CHANGES; i++) {
      messaging.write(conversation, lea, "Message " + i);
    }
    Changes tooFar = changes(tom, 0);
    assertTrue(tooFar.reset());
    assertTrue(tooFar.messages().isEmpty());
    assertEquals(MessageService.MAX_CHANGES + 1, tooFar.rev());
    assertFalse(changes(tom, 1).reset());
    assertEquals(MessageService.MAX_CHANGES, changes(tom, 1).messages().size());
    // A database restored from a backup gives its numbers again.
    assertTrue(changes(tom, 5000).reset());
  }

  @Test
  void amongMembers_onlyTheAuthorCorrectsOrDeletes_andOnlyForAWhile() {
    MessageView sent = send(lea, "Départ 8 h");
    assertThrows(
        ForbiddenException.class, () -> as(tom, () -> messageService.edit(id, sent.id(), "9 h")));
    assertThrows(
        ForbiddenException.class,
        () ->
            as(
                tom,
                () -> {
                  messageService.delete(id, sent.id());
                  return null;
                }));

    messaging.age(sent.id(), Instant.now().minus(MessageService.EDIT_WINDOW).minusSeconds(5));
    assertThrows(
        ForbiddenException.class, () -> as(lea, () -> messageService.edit(id, sent.id(), "9 h")));
    messaging.setState(conversation, ConversationState.ARCHIVED);
    as(
        lea,
        () -> {
          messageService.delete(id, sent.id());
          return null;
        });
    assertNull(messaging.storedBody(sent.id()));
  }

  @Test
  void anOrganizerDeletesAnyMessage_butCorrectsNone() {
    MessageView sent = send(tom, "Hors sujet");
    assertThrows(
        ForbiddenException.class, () -> as(lea, () -> messageService.edit(id, sent.id(), "Autre")));
    as(
        lea,
        () -> {
          messageService.delete(id, sent.id());
          return null;
        });
    assertNull(messaging.storedBody(sent.id()));
  }

  @Test
  void withoutMessagingInTheTeam_orOnASuspendedSite_nothingIsThere() {
    send(lea, "Bonjour");
    messaging.suspend(domain, true);
    assertThrows(ConversationNotFoundException.class, () -> changes(lea, 0));
    messaging.suspend(domain, false);
    assertEquals(1, changes(lea, 0).messages().size());
    messaging.disable(team);
    assertThrows(ConversationNotFoundException.class, () -> changes(lea, 0));
  }

  @Test
  void aTextFromSomeoneBlocked_isHandedToTheOthersOnly() {
    dataService.createBlock(tom, lea);
    send(lea, "Bonjour");
    MessageView view = changes(tom, 0).messages().getFirst();
    assertNull(view.text());
    assertEquals(MessageMask.BLOCKED, view.mask());
    assertEquals("Bonjour", changes(lea, 0).messages().getFirst().text());
  }

  @Test
  void aBurstOfMessages_isStopped() {
    for (int i = 0; i < 20; i++) {
      send(tom, "Message " + i);
    }
    assertThrows(TooManyRequestsException.class, () -> send(tom, "Encore"));
    send(lea, "Du calme");
  }

  @Test
  void aMessageOfAnotherConversation_isNotFoundHere() {
    Conversation other =
        messaging.save(
            Conversation.ofTeam(
                team, "Autre", ConversationReadPolicy.TEAM, ConversationWritePolicy.READERS, true));
    Long elsewhere = messaging.write(other, lea, "Ailleurs");
    assertThrows(
        ConversationNotFoundException.class,
        () -> as(lea, () -> messageService.edit(id, elsewhere, "Ici")));
  }

  @Test
  void aTextHiddenByModeration_isHandedToNobody() {
    MessageView sent = send(lea, "Insulte");
    messaging.hide(sent.id());
    for (User reader : List.of(lea, tom)) {
      MessageView view = changes(reader, 0).messages().getFirst();
      assertNull(view.text());
      assertEquals(MessageMask.HIDDEN, view.mask());
    }
  }

  @Test
  void theDeviceIdOfAMessage_isForItsAuthorOnly() {
    MessageView sent = send(lea, "Bonjour");
    assertNotNull(sent.clientId());
    assertEquals(sent.clientId(), changes(lea, 0).messages().getFirst().clientId());
    assertNull(changes(tom, 0).messages().getFirst().clientId());
    assertFalse(sent.toString().contains("Bonjour"));
  }

  @Test
  void textsAreChecked() {
    for (String bad : List.of("", "   \n", "x".repeat(MessageService.MAX_LENGTH + 1))) {
      assertThrows(BadRequestException.class, () -> send(lea, bad));
    }
    send(lea, "x".repeat(MessageService.MAX_LENGTH));
  }

  @Test
  void aReplyNamesAMessageOfTheConversation() {
    send(lea, "Qui vient ?");
    assertEquals(
        1L, as(tom, () -> messageService.send(id, UUID.randomUUID(), "Moi", 1L)).replyToSeq());
    for (long missing : new long[] {0, 3}) {
      assertThrows(
          BadRequestException.class,
          () -> as(tom, () -> messageService.send(id, UUID.randomUUID(), "Moi", missing)));
    }
  }

  /** Someone who came into a private channel does not read what was said before. */
  @Test
  void aNewcomerStartsWhereTheyCameIn() {
    Conversation channel = messaging.save(Conversation.privateGroup(domain, "Entre nous"));
    messaging.join(channel, lea, ConversationMembership.MANAGER, 1);
    Long before = messaging.write(channel, lea, "Avant");
    messaging.write(channel, lea, "Après");
    messaging.join(channel, tom, ConversationMembership.MEMBER, 2);

    Long channelId = channel.getId();
    Page page = as(tom, () -> messageService.page(channelId, null));
    assertEquals(List.of("Après"), texts(page.messages()));
    assertEquals(2, page.firstSeq());
    assertEquals(
        List.of("Après"),
        texts(as(tom, () -> messageService.changesSince(channelId, 0)).messages()));
    // A correction of what came before is not a way in either.
    as(lea, () -> messageService.edit(channelId, before, "Avant, corrigé"));
    assertTrue(as(tom, () -> messageService.changesSince(channelId, 2)).messages().isEmpty());
    assertThrows(
        BadRequestException.class,
        () -> as(tom, () -> messageService.send(channelId, UUID.randomUUID(), "Quoi ?", 1L)));
    assertEquals(2, as(lea, () -> messageService.page(channelId, null)).messages().size());
  }

  @Test
  void theReadingMarkNeverGoesBack_norPastTheLastMessage() {
    send(lea, "Un");
    send(lea, "Deux");
    assertEquals(2, messaging.lastRead(conversation, lea), "one's own message is unread");
    for (long[] step : new long[][] {{2, 2}, {1, 2}, {99, 2}, {-5, 2}}) {
      as(
          tom,
          () -> {
            messageService.markRead(id, step[0]);
            return null;
          });
      assertEquals(step[1], messaging.lastRead(conversation, tom));
    }
  }

  @Test
  void changingTheKey_losesNoMessage() {
    MessageView kept = send(lea, "Gardé");
    MessageView deleted = send(lea, "Supprimé");
    as(
        lea,
        () -> {
          messageService.delete(id, deleted.id());
          return null;
        });
    MessageView broken = send(lea, "Abîmé");
    long rev = changes(lea, 0).rev();
    messaging.setStoredBody(broken.id(), new byte[] {1, 2, 3});

    String oldKey = Base64.getEncoder().encodeToString(filled(1));
    String newKey = Base64.getEncoder().encodeToString(filled(7));
    MessageReencryption job = new MessageReencryption();
    job.em = em;
    job.cipher = MessageCipher.withKeys(newKey, oldKey);

    assertEquals(new MessageReencryption.Result(1, 1), job.run());
    byte[] rewritten = messaging.storedBody(kept.id());
    assertEquals("Gardé", MessageCipher.withKeys(newKey, null).decrypt(rewritten, id, kept.id()));
    assertEquals(new MessageReencryption.Result(0, 1), job.run());
    assertArrayEquals(rewritten, messaging.storedBody(kept.id()));
    messaging.setStoredBody(broken.id(), cipher.encrypt("Abîmé", id, broken.id()));
    messaging.setStoredBody(kept.id(), cipher.encrypt("Gardé", id, kept.id()));
    assertEquals(rev, changes(lea, 0).rev(), "a new key is not a change for the readers");
  }

  private static byte[] filled(int value) {
    byte[] key = new byte[32];
    Arrays.fill(key, (byte) value);
    return key;
  }
}
