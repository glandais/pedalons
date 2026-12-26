package fr.pedalons.service.messaging;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.domain.comment.Comment;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.admin.AdminTeamAttributesRequest;
import fr.pedalons.dto.comments.request.CommentListQuery;
import fr.pedalons.dto.comments.request.CommentRequest;
import fr.pedalons.dto.comments.response.CommentDto;
import fr.pedalons.dto.comments.response.CommentListResponse;
import fr.pedalons.dto.messaging.request.ConversationNotificationsRequest;
import fr.pedalons.dto.messaging.response.ConversationDto;
import fr.pedalons.dto.messaging.response.ConversationListResponse;
import fr.pedalons.dto.messaging.response.RideConversationsDto;
import fr.pedalons.enums.ConversationNotifyLevel;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.MessageMask;
import fr.pedalons.enums.PushPlatform;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.push.FcmClient;
import fr.pedalons.service.admin.AdminTeamService;
import fr.pedalons.service.comment.CommentService;
import fr.pedalons.service.messaging.MessageService.MessageView;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.AsCaller;
import fr.pedalons.util.AsCaller.Caller;
import fr.pedalons.util.PushDeviceTestData;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import fr.pedalons.util.TransactionRace;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/**
 * The discussion of a ride and the channels of its groups (docs/LEDGER_*.md MSG-2): turned on over
 * the comments and back off, listed, pushed, kept, forgotten. Who reads: MessagingAccessMatrixTest.
 */
@QuarkusTest
class RideMessagingTest extends AbstractBaseTest {

  @InjectMock FcmClient fcm;

  @Inject ConversationService conversationService;
  @Inject MessageService messageService;
  @Inject CommentService commentService;
  @Inject AdminTeamService adminTeamService;
  @Inject MessagePushSender pushSender;
  @Inject MessageRetention retention;
  @Inject MessageAuthorship authorship;
  @Inject MessagingTestData messaging;
  @Inject PushDeviceTestData devices;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject TransactionRace race;
  @Inject AsCaller asCaller;

  private Domain domain;
  private Team team;
  private User platformAdmin;
  private User lea;
  private User tom;
  private User zoe;
  private Ride ride;
  private RideGroup group;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    platformAdmin = dataService.createPlatformAdminUser("platform@example.com", "P");
    lea = dataService.createUser("lea@example.com", "Léa");
    tom = dataService.createUser("tom@example.com", "Tom");
    zoe = dataService.createUser("zoe@example.com", "Zoé");
    team = dataService.createTeam(lea, "Team", "team", Visibility.PUBLIC);
    dataService.addUserToTeam(tom, team, TeamRole.MEMBER);
    dataService.addUserToTeam(zoe, team, TeamRole.MEMBER);
    ride = dataService.createRide(team, lea, "Boucle", "boucle", Instant.now());
    group = dataService.createRideGroup(lea, ride, "Rapides");
    when(fcm.isConfigured()).thenReturn(true);
  }

  private <T> T as(User user, Callable<T> body) {
    return asCaller.call(Caller.of(domain, user), body);
  }

  private void messaging(boolean on) {
    as(
        platformAdmin,
        () ->
            adminTeamService.updateTeamAttributes(
                TsidUtils.toString(team.getId()), new AdminTeamAttributesRequest(null, null, on)));
  }

  private CommentListResponse comments(User user) {
    return as(
        user,
        () -> commentService.listComments("team", "boucle", EntityType.RIDE, CommentListQuery.ALL));
  }

  private CommentDto comment(User user, String text, String parentId) {
    return as(
        user,
        () ->
            commentService.createComment(
                "team", "boucle", EntityType.RIDE, new CommentRequest(text, parentId)));
  }

  private RideConversationsDto conversations(User user) {
    return as(user, () -> conversationService.ofRide("team", "boucle"));
  }

  private Long discussion() {
    ConversationDto discussion = conversations(lea).discussion();
    assertNotNull(discussion);
    return TsidUtils.toLong(discussion.id());
  }

  private Long channel() {
    return TsidUtils.toLong(
        as(lea, () -> conversationService.open("team", "boucle", TsidUtils.toString(group.getId())))
            .id());
  }

  private MessageView send(User user, Long conversationId, String text, Long replyToSeq) {
    return as(user, () -> messageService.send(conversationId, UUID.randomUUID(), text, replyToSeq));
  }

  private List<MessageView> messages(User user, Long conversationId) {
    return as(user, () -> messageService.page(conversationId, null)).messages().reversed();
  }

  private void delete(User user, Long conversationId, Long messageId) {
    as(
        user,
        () -> {
          messageService.delete(conversationId, messageId);
          return null;
        });
  }

  // ---- on, and back off

  @Test
  void turnedOn_theCommentsAreTheMessages_unreadForNobody() {
    CommentDto question = comment(lea, "Qui vient ?", null);
    CommentDto answer = comment(tom, "Moi", question.id());

    messaging(true);

    List<MessageView> messages = messages(zoe, discussion());
    assertEquals(List.of("Qui vient ?", "Moi"), messages.stream().map(MessageView::text).toList());
    assertEquals(
        List.of(question.id(), answer.id()),
        messages.stream().map(message -> TsidUtils.toString(message.id())).toList());
    assertEquals(question.createdAt(), messages.getFirst().createdAt());
    assertEquals(1L, messages.getLast().replyToSeq());
    assertEquals(0, conversations(zoe).discussion().unread());
    assertEquals(2, comments(zoe).total());
    pushSender.sendDue(Instant.now().plusSeconds(60));
    assertEquals(0L, messaging.value("select count(*) from conversation_pushes", Long.class));
  }

  /** What an installed app shows: threads of one level, whatever answers what on the site. */
  @Test
  void theCommentsOfAnInstalledApp_areTheDiscussion() {
    messaging(true);
    CommentDto question = comment(lea, "Qui vient ?", null);
    Long id = discussion();
    MessageView answer = send(tom, id, "Moi", 1L);
    send(zoe, id, "Et moi", answer.seq());
    channel();
    send(lea, channel(), "Entre nous", null);

    CommentListResponse seen = comments(zoe);
    assertEquals(3, seen.total());
    assertEquals(1, seen.items().size());
    CommentDto root = seen.items().getFirst();
    assertEquals(question.id(), root.id());
    assertEquals(
        List.of("Moi", "Et moi"), root.replies().stream().map(CommentDto::content).toList());
    assertFalse(seen.toString().contains("Entre nous"));

    // Its first message gone, the thread stays under a tombstone.
    as(
        lea,
        () -> {
          commentService.deleteComment(
              "team", "boucle", EntityType.RIDE, TsidUtils.toLong(question.id()));
          return null;
        });
    root = comments(zoe).items().getFirst();
    assertTrue(root.deleted());
    assertEquals("", root.content());
    assertEquals(2, root.replies().size());
    assertEquals(MessageMask.DELETED, messages(zoe, id).getFirst().mask());
  }

  @Test
  void turnedOff_nothingWrittenIsLost_nothingDeletedComesBack_noChannelLeaks() {
    CommentDto kept = comment(lea, "Gardé", null);
    CommentDto deleted = comment(tom, "Retiré", null);
    CommentDto answer = comment(zoe, "Réponse", deleted.id());
    messaging(true);
    Long id = discussion();
    delete(tom, id, TsidUtils.toLong(deleted.id()));
    send(zoe, id, "Écrit depuis", 1L);
    send(lea, channel(), "Entre nous", null);

    messaging(false);

    CommentListResponse seen = comments(tom);
    assertFalse(seen.toString().contains("Entre nous"));
    assertFalse(seen.toString().contains("Retiré"));
    assertEquals(
        List.of("Gardé", "Réponse"), seen.items().stream().map(CommentDto::content).toList());
    assertEquals("Écrit depuis", seen.items().getFirst().replies().getFirst().content());
    assertThrows(ConversationNotFoundException.class, () -> messages(lea, id));

    // On again: what was written and deleted in between counts too, and nothing is there twice.
    comment(tom, "Entre-temps", kept.id());
    as(
        zoe,
        () -> {
          commentService.deleteComment(
              "team", "boucle", EntityType.RIDE, TsidUtils.toLong(answer.id()));
          return null;
        });
    messaging(true);
    assertEquals(
        List.of("Gardé", "Écrit depuis", "Entre-temps"),
        messages(zoe, id).stream()
            .filter(message -> message.mask() == null)
            .map(MessageView::text)
            .toList());
    assertEquals("Entre nous", messages(lea, channel()).getFirst().text());
  }

  /** The app sends a comment while the team moves to messages: it is a message, or taken over. */
  @Test
  void aCommentWrittenDuringTheChange_isNotLeftBehind() throws Exception {
    race.run(
        domain,
        tom,
        () ->
            commentService.createComment(
                "team", "boucle", EntityType.RIDE, new CommentRequest("Juste avant", null)),
        platformAdmin,
        () ->
            adminTeamService.updateTeamAttributes(
                TsidUtils.toString(team.getId()),
                new AdminTeamAttributesRequest(null, null, true)));
    assertEquals("Juste avant", messages(lea, discussion()).getFirst().text());
  }

  @Test
  void anErasedAuthor_leavesAPlaceAndNoName() {
    CommentDto question = comment(tom, "Qui vient ?", null);
    comment(zoe, "Moi", question.id());
    messaging(true);
    Long id = discussion();
    send(tom, id, "Alors ?", null);

    assertEquals(
        List.of("Qui vient ?", "Alors ?"),
        authorship.writtenBy(domain.getId(), tom.getId()).stream()
            .map(MessageAuthorship.Written::text)
            .toList());
    QuarkusTransaction.requiringNew().run(() -> authorship.forget(tom.getId()));

    List<MessageView> messages = messages(zoe, id);
    assertEquals(3, messages.size());
    assertNull(messages.getFirst().text());
    assertEquals("Moi", messages.get(1).text());
    assertTrue(authorship.writtenBy(domain.getId(), tom.getId()).isEmpty());
  }

  // ---- the list

  @Test
  void theListTellsWhatIsFollowed_andWhatIsOnlyThere() {
    messaging(true);
    dataService.createParticipation(group, tom);
    Long channel = channel();
    send(lea, channel, "Départ 8 h", null);
    comment(lea, "Qui vient ?", null);

    ConversationListResponse toms = as(tom, () -> conversationService.list());
    assertTrue(toms.available());
    assertEquals(2, toms.items().size());
    assertEquals(2, toms.unread());
    ConversationListResponse zoes = as(zoe, () -> conversationService.list());
    assertEquals(1, zoes.items().size());
    assertEquals(0, zoes.unread());
    assertTrue(zoes.otherUnread());

    as(
        tom,
        () -> {
          messageService.markRead(channel, 1);
          return null;
        });
    assertEquals(1, as(tom, () -> conversationService.list()).unread());
    assertFalse(as(platformAdmin, () -> conversationService.list()).available());
  }

  @Test
  void theChannelOfAGroup_isOpenedByWhoLeadsIt() {
    messaging(true);
    dataService.createParticipation(group, tom);
    String groupId = TsidUtils.toString(group.getId());
    assertThrows(
        ForbiddenException.class,
        () -> as(tom, () -> conversationService.open("team", "boucle", groupId)));
    dataService.setRideGroupLeader(group, tom);
    ConversationDto opened = as(tom, () -> conversationService.open("team", "boucle", groupId));
    assertEquals(2, opened.readerCount());
    assertEquals(
        opened.id(), as(lea, () -> conversationService.open("team", "boucle", groupId)).id());
    RideConversationsDto zoes = conversations(zoe);
    assertFalse(zoes.groups().getFirst().readable());
    assertNull(zoes.groups().getFirst().conversation());
    assertNull(zoes.groups().getFirst().readerCount());
  }

  // ---- pushes

  @SuppressWarnings("unchecked")
  @Test
  void onePushForABurst_sayingWhoAndWhere_neverWhat() throws Exception {
    messaging(true);
    dataService.createParticipation(group, tom);
    devices.seed(tom, PushPlatform.ANDROID, "tom-phone");
    devices.seed(zoe, PushPlatform.ANDROID, "zoe-phone");
    devices.seed(lea, PushPlatform.ANDROID, "lea-phone");
    Long channel = channel();
    send(lea, channel, "Le code est 1234", null);
    assertEquals(0, pushSender.sendDue(Instant.now()), "sent before the delay");
    send(lea, channel, "Et venez à l'heure", null);

    assertEquals(1, pushSender.sendDue(Instant.now().plusSeconds(30)));
    ArgumentCaptor<String> title = ArgumentCaptor.forClass(String.class);
    ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
    ArgumentCaptor<Map<String, String>> data = ArgumentCaptor.forClass(Map.class);
    verify(fcm, times(1))
        .send(
            eq("tom-phone"),
            eq(PushPlatform.ANDROID),
            title.capture(),
            body.capture(),
            data.capture(),
            any());
    assertEquals("Rapides · Boucle", title.getValue());
    assertEquals("2 nouveaux messages, dont un de Léa", body.getValue());
    assertEquals(
        "/teams/team/rides/boucle/groups/" + TsidUtils.toString(group.getId()),
        data.getValue().get("path"));
    assertFalse(data.getValue().toString().contains("1234"));
    assertEquals(0, pushSender.sendDue(Instant.now().plusSeconds(60)));
  }

  @Test
  void readMeanwhile_erased_orNoLongerAReader_nothingIsPushed() throws Exception {
    messaging(true);
    dataService.createParticipation(group, tom);
    devices.seed(tom, PushPlatform.ANDROID, "tom-phone");
    Long channel = channel();

    send(lea, channel, "Un", null);
    as(
        tom,
        () -> {
          messageService.markRead(channel, 1);
          return null;
        });
    MessageView second = send(lea, channel, "Deux", null);
    delete(lea, channel, second.id());
    assertEquals(0, pushSender.sendDue(Instant.now().plusSeconds(30)));

    send(lea, channel, "Trois", null);
    dataService.removeMember(tom, team);
    assertEquals(0, pushSender.sendDue(Instant.now().plusSeconds(30)));
    verify(fcm, never()).send(any(), any(), any(), any(), any(), any());
  }

  /** In the discussion of the ride, open to the whole team, only an answer to oneself is pushed. */
  @Test
  void inTheDiscussion_onlyAnswersArePushed_unlessAskedOtherwise() throws Exception {
    messaging(true);
    dataService.createParticipation(group, tom);
    devices.seed(tom, PushPlatform.ANDROID, "tom-phone");
    devices.seed(zoe, PushPlatform.ANDROID, "zoe-phone");
    comment(tom, "Quel temps ?", null);
    Long id = discussion();
    send(lea, id, "Bonjour", null);
    assertEquals(0, pushSender.sendDue(Instant.now().plusSeconds(30)));

    send(lea, id, "Grand soleil", 1L);
    assertEquals(1, pushSender.sendDue(Instant.now().plusSeconds(30)));
    verify(fcm)
        .send(
            eq("tom-phone"),
            any(),
            eq("Boucle"),
            eq("Léa a répondu à votre message"),
            any(),
            any());

    as(
        zoe,
        () ->
            conversationService.setNotifications(
                id, new ConversationNotificationsRequest(ConversationNotifyLevel.ALL, null)));
    send(lea, id, "Encore", null);
    assertEquals(1, pushSender.sendDue(Instant.now().plusSeconds(30)));
    verify(fcm).send(eq("zoe-phone"), any(), any(), any(), any(), any());
  }

  // ---- 24 months

  @Test
  void afterTwoYears_messagesAreGone_andTheCommentsTheyCameFrom() {
    Comment old = dataService.createComment(lea, ride, "Il y a longtemps");
    messaging(true);
    Long id = discussion();
    messaging.age(old.getId(), Instant.now().minus(Duration.ofDays(740)));
    send(tom, id, "Récent", null);

    assertEquals(1, retention.purge(Instant.now()));
    assertEquals(0, retention.purge(Instant.now()));

    assertEquals(List.of("Récent"), messages(tom, id).stream().map(MessageView::text).toList());
    assertEquals(2, as(tom, () -> messageService.page(id, null)).firstSeq());
    assertEquals(
        "",
        messaging.value("select content from comments where id = ?1", String.class, old.getId()));
  }
}
