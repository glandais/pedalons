package fr.pedalons.service.gps;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.exception.InternalException;
import fr.pedalons.domain.gps.GpsServiceConnection;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.infrastructure.security.TokenEncryptionService;
import fr.pedalons.repository.gps.DomainGpsCredentialRepository;
import fr.pedalons.repository.gps.GpsServiceConnectionRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.Base64;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Changing {@code ENCRYPTION_KEY} loses no GPS connection (docs/LEDGER_*.md AUD-10). */
@QuarkusTest
class GpsSecretsReencryptionTest extends AbstractResourceTest {

  private static final String OLD_KEY = Base64.getEncoder().encodeToString(new byte[32]);
  private static final String NEW_KEY = Base64.getEncoder().encodeToString(filled());

  @Inject GpsServiceConnectionRepository connectionRepository;
  @Inject DomainGpsCredentialRepository credentialRepository;
  @Inject EntityManager em;

  private final TokenEncryptionService before = TokenEncryptionService.withKeys(OLD_KEY, null);
  private final TokenEncryptionService during = TokenEncryptionService.withKeys(NEW_KEY, OLD_KEY);
  private final TokenEncryptionService after = TokenEncryptionService.withKeys(NEW_KEY, null);

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  private static byte[] filled() {
    byte[] key = new byte[32];
    java.util.Arrays.fill(key, (byte) 7);
    return key;
  }

  private GpsSecretsReencryption job() {
    GpsSecretsReencryption job = new GpsSecretsReencryption();
    job.encryptionService = during;
    job.em = em;
    return job;
  }

  @Test
  void bothKeysAreRead_onlyTheCurrentOneIsWritten() {
    assertEquals("token", during.decrypt(before.encrypt("token")));
    assertEquals("token", after.decrypt(during.encrypt("token")));
    assertThrows(InternalException.class, () -> after.decrypt(before.encrypt("token")));
    assertTrue(during.isRotating());
    assertFalse(after.isRotating());
  }

  @Test
  void everyStoredSecretMovesToTheCurrentKey_once() {
    dataService.createDomainGpsCredential(
        domain, GpsServiceType.HAMMERHEAD, "client", before.encrypt("secret"));
    Long id =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              GpsServiceConnection connection = new GpsServiceConnection();
              connection.setUser(em.getReference(User.class, user1.getId()));
              connection.setServiceType(GpsServiceType.HAMMERHEAD);
              connection.setAccessTokenEncrypted(before.encrypt("access"));
              connection.setRefreshTokenEncrypted(before.encrypt("refresh"));
              connection.setConnectedAt(Instant.now());
              connectionRepository.persistAndFlush(connection);
              return connection.getId();
            });

    assertEquals(new GpsSecretsReencryption.Result(3, 0), job().run());

    QuarkusTransaction.requiringNew()
        .run(() -> {
          GpsServiceConnection connection = connectionRepository.findById(id);
          assertEquals("access", after.decrypt(connection.getAccessTokenEncrypted()));
          assertEquals("refresh", after.decrypt(connection.getRefreshTokenEncrypted()));
          assertEquals(
              "secret",
              after.decrypt(credentialRepository.listAll().getFirst().getClientSecretEncrypted()));
        });
    assertEquals(new GpsSecretsReencryption.Result(0, 0), job().run());
  }
}
