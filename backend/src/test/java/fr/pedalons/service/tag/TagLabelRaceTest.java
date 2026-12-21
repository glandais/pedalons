package fr.pedalons.service.tag;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.tag.Tag;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.tags.request.TagCreateRequest;
import fr.pedalons.dto.tags.request.TagUpdateRequest;
import fr.pedalons.enums.TagColor;
import fr.pedalons.enums.TagTarget;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.tag.TagRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import fr.pedalons.util.TransactionRace;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Two admins writing the same label at the same instant (docs/LEDGER_*.md API-59): both pass
 * {@code existsLabel}, the unique index on {@code lower(label)} refuses the slower one, and {@code
 * TagService.flushLabel} turns that into the 409 of a label already taken, not a 500.
 *
 * <p>The tests build the schema from the entities, which cannot express that index: it is created
 * here for the time of a test, from the very statement of the migration.
 */
@QuarkusTest
class TagLabelRaceTest extends AbstractBaseTest {

  private static final String MIGRATION = "/db/migration/V55__tags.sql";
  private static final Pattern UNIQUE_INDEX =
      Pattern.compile("create unique index uk_tags_team_type_label[^;]+");

  @Inject TagService tagService;
  @Inject TagRepository tagRepository;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject EntityManager em;
  @Inject TransactionRace race;

  private Domain domain;
  private Team team;
  private User admin;
  private User otherAdmin;

  @BeforeEach
  void setUp() throws IOException {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    admin = dataService.createUser("admin@example.com", "Admin");
    otherAdmin = dataService.createUser("other-admin@example.com", "Other Admin");
    team = dataService.createTeam(admin, "Test Team", "test-team", Visibility.PUBLIC);
    dataService.addUserToTeam(otherAdmin, team, TeamRole.ADMIN);
    sql(uniqueIndexOfTheMigration());
  }

  @AfterEach
  void dropIndex() {
    sql("drop index if exists uk_tags_team_type_label");
  }

  @Test
  void twoCreationsOfTheSameLabelAtTheSameInstant_giveOneTagAndOneConflict() {
    ConflictException refused =
        assertThrows(
            ConflictException.class,
            () ->
                race.run(
                    domain, admin, () -> create("Gravel"), otherAdmin, () -> create("gravel")));

    assertEquals(ErrorCode.TAG_LABEL_TAKEN, refused.getErrorCode());
    assertEquals(List.of("Gravel"), labels());
  }

  @Test
  void aRenameToALabelBeingCreatedAtTheSameInstant_isAConflict() {
    String tagId =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              Tag tag = new Tag(admin, team, TagTarget.RIDE, "Route", TagColor.BLUE);
              tagRepository.persist(tag);
              return TsidUtils.toString(tag.getId());
            });

    ConflictException refused =
        assertThrows(
            ConflictException.class,
            () ->
                race.run(
                    domain,
                    admin,
                    () -> create("Gravel"),
                    otherAdmin,
                    () ->
                        tagService.updateTag(
                            team.getSlug(), tagId, new TagUpdateRequest("gravel", null))));

    assertEquals(ErrorCode.TAG_LABEL_TAKEN, refused.getErrorCode());
    assertEquals(List.of("Gravel", "Route"), labels());
  }

  private void create(String label) {
    tagService.createTag(
        team.getSlug(), new TagCreateRequest(TagTarget.RIDE, label, TagColor.GREEN));
  }

  private List<String> labels() {
    return QuarkusTransaction.requiringNew()
        .call(() -> tagRepository.listAll().stream().map(Tag::getLabel).sorted().toList());
  }

  private String uniqueIndexOfTheMigration() throws IOException {
    try (InputStream in = getClass().getResourceAsStream(MIGRATION)) {
      Matcher matcher = UNIQUE_INDEX.matcher(new String(in.readAllBytes(), StandardCharsets.UTF_8));
      if (!matcher.find()) {
        throw new IllegalStateException("no uk_tags_team_type_label in " + MIGRATION);
      }
      return matcher.group();
    }
  }

  private void sql(String statement) {
    QuarkusTransaction.requiringNew().run(() -> em.createNativeStatement(statement).execute());
  }
}
