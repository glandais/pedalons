package fr.pedalons.api.admin;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.gps.DomainGpsCredential;
import fr.pedalons.dto.admin.CreateGpsCredentialRequest;
import fr.pedalons.dto.admin.UpdateGpsCredentialRequest;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.infrastructure.security.TokenEncryptionService;
import fr.pedalons.repository.gps.DomainGpsCredentialRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** A domain's GPS credential: its client ID and its secret, never returned. */
@QuarkusTest
class AdminGpsCredentialResourceTest extends AbstractResourceTest {

  @Inject DomainGpsCredentialRepository credentialRepository;
  @Inject TokenEncryptionService tokenEncryptionService;

  private String adminToken;
  private String credentialsPath;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    adminToken =
        jwtService.generateAccessToken(
            dataService.createPlatformAdminUser("admin@example.com", "Platform Admin"));
    credentialsPath =
        "/api/admin/domains/" + TsidUtils.toString(domain.getId()) + "/gps-credentials";
  }

  private io.restassured.response.ValidatableResponse create(CreateGpsCredentialRequest request) {
    return given()
        .auth()
        .oauth2(adminToken)
        .contentType("application/json")
        .body(request)
        .when()
        .post(credentialsPath)
        .then();
  }

  private DomainGpsCredential stored(String id) {
    return QuarkusTransaction.requiringNew()
        .call(() -> credentialRepository.findById(TsidUtils.toLong(id)));
  }

  private void update(String id, UpdateGpsCredentialRequest request) {
    given()
        .auth()
        .oauth2(adminToken)
        .contentType("application/json")
        .body(request)
        .when()
        .put(credentialsPath + "/" + id)
        .then()
        .statusCode(200)
        .body("clientId", equalTo(request.clientId()))
        .body("active", equalTo(request.active()));
  }

  @Test
  void update_keepsTheSecretWhenOmittedAndReplacesItWhenGiven() {
    String id =
        create(new CreateGpsCredentialRequest(GpsServiceType.GARMIN, "id", "secret", true))
            .statusCode(201)
            .body("clientId", equalTo("id"))
            .extract()
            .path("id");

    update(id, new UpdateGpsCredentialRequest("other-id", null, false));
    assertEquals("secret", tokenEncryptionService.decrypt(stored(id).getClientSecretEncrypted()));

    update(id, new UpdateGpsCredentialRequest("other-id", "rotated", true));
    assertEquals("rotated", tokenEncryptionService.decrypt(stored(id).getClientSecretEncrypted()));
  }
}
