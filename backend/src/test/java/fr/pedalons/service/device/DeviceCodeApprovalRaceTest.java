package fr.pedalons.service.device;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.domain.auth.DeviceCode;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.repository.auth.DeviceCodeRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import fr.pedalons.util.TransactionRace;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Two approvals of one device code at the same instant (docs/LEDGER_*.md AUD-16): without the row
 * lock of {@code findValidByUserCodeForUpdate}, both read the code unapproved, both answer 200, and
 * the device opens on the account of whichever commits last.
 */
@QuarkusTest
class DeviceCodeApprovalRaceTest extends AbstractBaseTest {

  @Inject DeviceAuthService deviceAuthService;
  @Inject DeviceCodeRepository deviceCodeRepository;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;
  @Inject TransactionRace race;

  private Domain domain;
  private User alice;
  private User bob;
  private String userCode;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    alice = dataService.createUser("alice@example.com", "Alice");
    bob = dataService.createUser("bob@example.com", "Bob");
    userCode = deviceAuthService.initiateDeviceCodeFlow("karoo").userCode();
  }

  @Test
  void aSecondAccountApprovingAtTheSameInstant_isRefused_andTheFirstOneKeepsTheDevice() {
    BadRequestException refused =
        assertThrows(
            BadRequestException.class,
            () -> race.run(domain, alice, this::approve, bob, this::approve));

    assertEquals(ErrorCode.TOKEN_INVALID, refused.getErrorCode());
    assertApprovedBy(alice);
  }

  @Test
  void theSameAccountApprovingTwiceAtTheSameInstant_isNotRefused() throws Exception {
    race.run(domain, alice, this::approve, alice, this::approve);

    assertApprovedBy(alice);
  }

  private void approve() {
    deviceAuthService.completeDeviceCodeFlow(userCode);
  }

  private void assertApprovedBy(User user) {
    QuarkusTransaction.requiringNew()
        .run(() -> {
          DeviceCode code = deviceCodeRepository.findByUserCode(userCode).orElseThrow();
          assertTrue(code.isAuthorized());
          assertEquals(user.getId(), code.getUser().getId());
        });
  }
}
