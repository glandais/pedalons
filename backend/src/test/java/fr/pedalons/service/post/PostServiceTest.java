package fr.pedalons.service.post;

import static fr.pedalons.util.WallTimes.wall;
import static org.junit.jupiter.api.Assertions.*;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.exception.PedalonsException;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.post.Post;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.posts.request.PostRequest;
import fr.pedalons.dto.posts.response.PostDto;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

@QuarkusTest
class PostServiceTest extends AbstractBaseTest {

  @Inject PostService postService;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject PedalonsQueryContext userService;
  @Inject DomainResolver domainResolver;

  private Domain domain;
  private Team publicTeam;
  private Team privateTeam;
  private User admin;
  private User organizer;
  private User member;
  private User nonMember;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    admin = dataService.createUser("admin@example.com", "Admin");
    publicTeam = dataService.createTeam(admin, "Public Team", "public-team", Visibility.PUBLIC);
    privateTeam = dataService.createTeam(admin, "Private Team", "private-team", Visibility.TEAM);
    organizer = dataService.createUser("organizer@example.com", "Organizer");
    member = dataService.createUser("member@example.com", "Member");
    nonMember = dataService.createUser("nonmember@example.com", "NonMember");
    dataService.addUserToTeam(organizer, publicTeam, TeamRole.ORGANIZER);
    dataService.addUserToTeam(member, publicTeam, TeamRole.MEMBER);
  }

  @Nested
  class GetPostDetail {

    @Test
    void shouldReturnPostForMember() {
      Post post =
          dataService.createPost(publicTeam, admin, "Test Post", Instant.now(), Visibility.PUBLIC);

      userService.setUserForTest(member);
      PostDto result = postService.getDto(publicTeam.getSlug(), post.getSlug());

      assertNotNull(result);
      assertEquals("Test Post", result.getName());
    }

    @Test
    void shouldReturnPublicPostForAnonymous() {
      Post post =
          dataService.createPost(
              publicTeam, admin, "Public Post", Instant.now(), Visibility.PUBLIC);

      userService.setUserForTest(null);
      PostDto result = postService.getDto(publicTeam.getSlug(), post.getSlug());

      assertNotNull(result);
    }

    @Test
    void shouldThrowForTeamPostForAnonymous() {
      Post post =
          dataService.createPost(publicTeam, admin, "Team Post", Instant.now(), Visibility.TEAM);

      userService.setUserForTest(null);
      assertThrows(
          PedalonsException.class, () -> postService.getDto(publicTeam.getSlug(), post.getSlug()));
    }

    @Test
    void shouldThrowForNonexistentPost() {
      userService.setUserForTest(admin);
      assertThrows(
          PedalonsException.class, () -> postService.getDto(publicTeam.getSlug(), "nonexistent"));
    }
  }

  @Nested
  class CreatePost {

    @Test
    void shouldCreatePostForOrganizer() {
      Instant dateTime = Instant.now();
      PostRequest request =
          new PostRequest(
              "New Post",
              MediaDto.builder().markdown("Content").build(),
              wall(dateTime),
              Status.PUBLISHED,
              Visibility.PUBLIC,
              null,
              null,
              null);

      userService.setUserForTest(organizer);
      PostDto result = postService.createPost(publicTeam.getSlug(), request);

      assertNotNull(result);
      assertEquals("New Post", result.getName());
      assertEquals(Visibility.PUBLIC, result.getVisibility());
      assertEquals(Status.PUBLISHED, result.getStatus());
    }

    @Test
    void shouldCreateDraftPost() {
      Instant dateTime = Instant.now();
      PostRequest request =
          new PostRequest(
              "Draft Post",
              MediaDto.builder().build(),
              wall(dateTime),
              Status.DRAFT,
              Visibility.PUBLIC,
              null,
              null,
              null);

      userService.setUserForTest(organizer);
      PostDto result = postService.createPost(publicTeam.getSlug(), request);

      assertEquals(Status.DRAFT, result.getStatus());
    }

    @Test
    void shouldCreatePostWithPublishAt() {
      Instant dateTime = Instant.now();
      Instant publishAt = dateTime.plus(1, ChronoUnit.DAYS);
      PostRequest request =
          new PostRequest(
              "Scheduled Post",
              MediaDto.builder().build(),
              wall(dateTime),
              Status.DRAFT,
              Visibility.PUBLIC,
              wall(publishAt),
              null,
              null);

      userService.setUserForTest(organizer);
      PostDto result = postService.createPost(publicTeam.getSlug(), request);

      assertEquals(publishAt, result.getPublishAt());
    }

    @Test
    void shouldThrowForMember() {
      PostRequest request =
          new PostRequest(
              "Post",
              MediaDto.builder().build(),
              wall(Instant.now()),
              Status.PUBLISHED,
              Visibility.PUBLIC,
              null,
              null,
              null);

      userService.setUserForTest(member);
      assertThrows(
          PedalonsException.class, () -> postService.createPost(publicTeam.getSlug(), request));
    }

    @Test
    void shouldAllowPublicPostInPrivateTeam() {
      PostRequest request =
          new PostRequest(
              "Public Post",
              MediaDto.builder().build(),
              wall(Instant.now()),
              Status.PUBLISHED,
              Visibility.PUBLIC,
              null,
              null,
              null);

      // Readable by link only: every team may publish by link (docs/LEDGER_*.md API-228)
      userService.setUserForTest(admin);
      assertEquals(
          Visibility.PUBLIC,
          postService.createPost(privateTeam.getSlug(), request).getVisibility());
    }

    @Test
    void shouldAllowTeamPostInPrivateTeam() {
      PostRequest request =
          new PostRequest(
              "Team Post",
              MediaDto.builder().build(),
              wall(Instant.now()),
              Status.PUBLISHED,
              Visibility.TEAM,
              null,
              null,
              null);

      userService.setUserForTest(admin);
      PostDto result = postService.createPost(privateTeam.getSlug(), request);

      assertNotNull(result);
      assertEquals(Visibility.TEAM, result.getVisibility());
    }

    @Test
    void shouldGenerateUniqueSlug() {
      Instant now = Instant.now();
      PostRequest request1 =
          new PostRequest(
              "Same Name",
              MediaDto.builder().build(),
              wall(now),
              Status.PUBLISHED,
              Visibility.PUBLIC,
              null,
              null,
              null);
      PostRequest request2 =
          new PostRequest(
              "Same Name",
              MediaDto.builder().build(),
              wall(now),
              Status.PUBLISHED,
              Visibility.PUBLIC,
              null,
              null,
              null);

      userService.setUserForTest(organizer);
      PostDto result1 = postService.createPost(publicTeam.getSlug(), request1);
      userService.setUserForTest(organizer);
      PostDto result2 = postService.createPost(publicTeam.getSlug(), request2);

      assertNotEquals(result1.getSlug(), result2.getSlug());
    }
  }

  @Nested
  class UpdatePost {

    @Test
    void shouldUpdateAllFields() {
      Post post =
          dataService.createPost(publicTeam, admin, "Original", Instant.now(), Visibility.PUBLIC);
      Instant newDateTime = Instant.now().plus(1, ChronoUnit.HOURS);
      PostRequest request =
          new PostRequest(
              "Updated",
              MediaDto.builder().markdown("New content").build(),
              wall(newDateTime),
              Status.DRAFT,
              Visibility.TEAM,
              null,
              null,
              null);

      userService.setUserForTest(organizer);
      PostDto result = postService.updatePost(publicTeam.getSlug(), post.getSlug(), request);

      assertEquals("Updated", result.getName());
      assertEquals(Visibility.TEAM, result.getVisibility());
      assertEquals(Status.DRAFT, result.getStatus());
    }

    @Test
    void shouldClearPublishAt() {
      Post post =
          dataService.createPost(publicTeam, admin, "Test", Instant.now(), Visibility.PUBLIC);
      PostRequest request =
          new PostRequest(
              "Test",
              MediaDto.builder().build(),
              wall(Instant.now()),
              Status.PUBLISHED,
              Visibility.PUBLIC,
              null,
              null,
              null);

      userService.setUserForTest(organizer);
      PostDto result = postService.updatePost(publicTeam.getSlug(), post.getSlug(), request);

      assertNull(result.getPublishAt());
    }

    @Test
    void shouldThrowForMember() {
      Post post =
          dataService.createPost(publicTeam, admin, "Test", Instant.now(), Visibility.PUBLIC);
      PostRequest request =
          new PostRequest(
              "Updated",
              MediaDto.builder().build(),
              wall(Instant.now()),
              Status.PUBLISHED,
              Visibility.PUBLIC,
              null,
              null,
              null);

      userService.setUserForTest(member);
      assertThrows(
          PedalonsException.class,
          () -> postService.updatePost(publicTeam.getSlug(), post.getSlug(), request));
    }

    @Test
    void shouldAllowPublicVisibilityInPrivateTeam() {
      Post post =
          dataService.createPost(privateTeam, admin, "Test", Instant.now(), Visibility.TEAM);
      PostRequest request =
          new PostRequest(
              "Test",
              MediaDto.builder().build(),
              wall(Instant.now()),
              Status.PUBLISHED,
              Visibility.PUBLIC,
              null,
              null,
              null);

      // Readable by link only: every team may publish by link (docs/LEDGER_*.md API-228)
      userService.setUserForTest(admin);
      assertEquals(
          Visibility.PUBLIC,
          postService.updatePost(privateTeam.getSlug(), post.getSlug(), request).getVisibility());
    }

    @Test
    void shouldAllowTeamPostUpdateInPrivateTeam() {
      Post post =
          dataService.createPost(privateTeam, admin, "Original", Instant.now(), Visibility.TEAM);
      PostRequest request =
          new PostRequest(
              "Updated Title",
              MediaDto.builder().build(),
              wall(Instant.now()),
              Status.PUBLISHED,
              Visibility.TEAM,
              null,
              null,
              null);

      userService.setUserForTest(admin);
      PostDto result = postService.updatePost(privateTeam.getSlug(), post.getSlug(), request);

      assertNotNull(result);
      assertEquals("Updated Title", result.getName());
      assertEquals(Visibility.TEAM, result.getVisibility());
      assertEquals(Status.PUBLISHED, result.getStatus());
    }

    @Test
    void shouldThrowForNonexistentPost() {
      PostRequest request =
          new PostRequest(
              "Test",
              MediaDto.builder().build(),
              wall(Instant.now()),
              Status.PUBLISHED,
              Visibility.PUBLIC,
              null,
              null,
              null);

      userService.setUserForTest(admin);
      assertThrows(
          PedalonsException.class,
          () -> postService.updatePost(publicTeam.getSlug(), "nonexistent", request));
    }
  }

  /** docs/LEDGER_*.md API-323. */
  @Nested
  class PublishDraft {

    private final Instant opened =
        Instant.now().minus(21, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
    private Post draft;

    @BeforeEach
    void setUp() {
      draft =
          dataService.createPost(
              publicTeam, admin, "Brouillon", opened, Visibility.PUBLIC, Status.DRAFT, null);
    }

    private PostRequest publishedAt(Instant dateTime) {
      return new PostRequest(
          "Brouillon",
          MediaDto.builder().build(),
          wall(dateTime),
          Status.PUBLISHED,
          Visibility.PUBLIC,
          null,
          null,
          null);
    }

    /** Read in its own transaction: the request's session would give back what it read before. */
    private Instant storedDate() {
      return dataService.getPost(draft.getId()).getDateTime();
    }

    @Test
    void throughTheUpdate_withTheDateSentBack_isDatedNow() {
      Instant before = Instant.now().truncatedTo(ChronoUnit.MILLIS);

      userService.setUserForTest(organizer);
      postService.updatePost(publicTeam.getSlug(), draft.getSlug(), publishedAt(opened));

      assertFalse(storedDate().isBefore(before));
    }

    @Test
    void throughTheStatusAlone_isDatedNow() {
      Instant before = Instant.now().truncatedTo(ChronoUnit.MILLIS);

      userService.setUserForTest(organizer);
      postService.updateStatus(publicTeam.getSlug(), draft.getSlug(), Status.PUBLISHED);

      assertFalse(storedDate().isBefore(before));
    }

    @Test
    void aDateChosenInTheSameRequest_isKept() {
      Instant chosen = opened.plus(2, ChronoUnit.DAYS);

      userService.setUserForTest(organizer);
      postService.updatePost(publicTeam.getSlug(), draft.getSlug(), publishedAt(chosen));

      assertEquals(chosen, storedDate());
    }

    @Test
    void aPublishedPostSavedAgain_keepsItsDate() {
      Post published =
          dataService.createPost(publicTeam, admin, "En ligne", opened, Visibility.PUBLIC);

      userService.setUserForTest(organizer);
      PostDto result =
          postService.updatePost(publicTeam.getSlug(), published.getSlug(), publishedAt(opened));

      assertEquals(opened, result.getDateTime());
    }

    @Test
    void aDateToCome_throughTheStatusAlone_isKept() {
      Instant toCome = Instant.now().plus(7, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
      draft =
          dataService.createPost(
              publicTeam, admin, "À venir", toCome, Visibility.PUBLIC, Status.DRAFT, null);

      changeStatus(Status.PUBLISHED);

      assertEquals(toCome, storedDate());
    }

    // Published again after a return to draft, a post keeps the date of its first publication.

    @Test
    void unpublishedThenPublishedAgain_keepsItsDate() {
      draft = dataService.createPost(publicTeam, admin, "En ligne", opened, Visibility.PUBLIC);

      changeStatus(Status.DRAFT);
      changeStatus(Status.PUBLISHED);

      assertEquals(opened, storedDate());
    }

    @Test
    void unpublishedThenPublishedAgain_throughTheUpdate_keepsItsDate() {
      draft = dataService.createPost(publicTeam, admin, "En ligne", opened, Visibility.PUBLIC);

      changeStatus(Status.DRAFT);
      postService.updatePost(publicTeam.getSlug(), draft.getSlug(), publishedAt(opened));

      assertEquals(opened, storedDate());
    }

    @Test
    void publishedCancelledThenReinstated_keepsTheDateOfItsPublication() {
      changeStatus(Status.PUBLISHED);
      Instant published = storedDate();

      changeStatus(Status.CANCELLED);
      changeStatus(Status.DRAFT);
      changeStatus(Status.PUBLISHED);

      assertEquals(published, storedDate());
    }

    @Test
    void cancelledWithoutEverBeingPublished_isDatedNowOncePublished() {
      draft =
          dataService.createPost(
              publicTeam, admin, "Annulée", opened, Visibility.PUBLIC, Status.CANCELLED, null);

      changeStatus(Status.DRAFT);
      assertEquals(opened, storedDate());

      Instant before = Instant.now().truncatedTo(ChronoUnit.MILLIS);
      changeStatus(Status.PUBLISHED);
      assertFalse(storedDate().isBefore(before));
    }

    private void changeStatus(Status status) {
      userService.setUserForTest(organizer);
      postService.updateStatus(publicTeam.getSlug(), draft.getSlug(), status);
    }
  }

  @Nested
  class DeletePost {

    @Test
    void shouldSoftDeletePost() {
      Post post =
          dataService.createPost(publicTeam, admin, "To Delete", Instant.now(), Visibility.PUBLIC);

      userService.setUserForTest(organizer);
      postService.deletePost(publicTeam.getSlug(), post.getSlug());

      assertThrows(
          PedalonsException.class, () -> postService.getDto(publicTeam.getSlug(), post.getSlug()));
    }

    @Test
    void shouldThrowForMember() {
      Post post =
          dataService.createPost(publicTeam, admin, "Test", Instant.now(), Visibility.PUBLIC);

      userService.setUserForTest(member);
      assertThrows(
          PedalonsException.class,
          () -> postService.deletePost(publicTeam.getSlug(), post.getSlug()));
    }

    @Test
    void shouldThrowForNonexistentPost() {
      userService.setUserForTest(admin);
      assertThrows(
          PedalonsException.class,
          () -> postService.deletePost(publicTeam.getSlug(), "nonexistent"));
    }
  }

  @Nested
  class UndeletePost {

    @Test
    void shouldRestoreDeletedPost() {
      Post post =
          dataService.createPost(publicTeam, admin, "To Restore", Instant.now(), Visibility.PUBLIC);

      userService.setUserForTest(organizer);
      postService.deletePost(publicTeam.getSlug(), post.getSlug());

      userService.setUserForTest(admin);
      PostDto result = postService.undeletePost(publicTeam.getSlug(), post.getSlug());

      assertFalse(result.isDeleted());
      assertEquals(post.getSlug(), result.getSlug());
    }

    @Test
    void shouldThrowForMember() {
      Post post =
          dataService.createPost(publicTeam, admin, "Test", Instant.now(), Visibility.PUBLIC);

      userService.setUserForTest(organizer);
      postService.deletePost(publicTeam.getSlug(), post.getSlug());

      userService.setUserForTest(member);
      assertThrows(
          PedalonsException.class,
          () -> postService.undeletePost(publicTeam.getSlug(), post.getSlug()));
    }
  }
}
