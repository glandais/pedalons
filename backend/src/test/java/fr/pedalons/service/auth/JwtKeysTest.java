package fr.pedalons.service.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.MessageDigest;
import java.security.interfaces.RSAPublicKey;
import java.util.Base64;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** The keys access tokens are signed and verified with, and their {@code kid} (docs/LEDGER_*.md API-268). */
class JwtKeysTest {

  @TempDir Path dir;

  private static KeyPair generate() throws Exception {
    KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
    generator.initialize(2048);
    return generator.generateKeyPair();
  }

  private static String pem(String label, byte[] der) {
    return "-----BEGIN "
        + label
        + "-----\n"
        + Base64.getMimeEncoder(64, "\n".getBytes()).encodeToString(der)
        + "\n-----END "
        + label
        + "-----\n";
  }

  private Path writePrivate(String name, KeyPair pair) throws Exception {
    return Files.writeString(dir.resolve(name), pem("PRIVATE KEY", pair.getPrivate().getEncoded()));
  }

  private Path writePublic(Path where, String name, KeyPair pair) throws Exception {
    Files.createDirectories(where);
    return Files.writeString(where.resolve(name), pem("PUBLIC KEY", pair.getPublic().getEncoded()));
  }

  /** RFC 7638: SHA-256 of {"e":…,"kty":"RSA","n":…}, base64url without padding. */
  private static String thumbprint(KeyPair pair) throws Exception {
    RSAPublicKey key = (RSAPublicKey) pair.getPublic();
    Base64.Encoder encoder = Base64.getUrlEncoder().withoutPadding();
    String json =
        "{\"e\":\""
            + encoder.encodeToString(unsigned(key.getPublicExponent().toByteArray()))
            + "\",\"kty\":\"RSA\",\"n\":\""
            + encoder.encodeToString(unsigned(key.getModulus().toByteArray()))
            + "\"}";
    return encoder.encodeToString(
        MessageDigest.getInstance("SHA-256")
            .digest(json.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
  }

  private static byte[] unsigned(byte[] bytes) {
    return bytes.length > 1 && bytes[0] == 0
        ? java.util.Arrays.copyOfRange(bytes, 1, bytes.length)
        : bytes;
  }

  private JwtKeys load(KeyPair current, Path acceptedDir) throws Exception {
    Path privateKey = writePrivate("privateKey.pem", current);
    Path publicKey = writePublic(dir, "publicKey.pem", current);
    JwtKeys keys = new JwtKeys();
    keys.load(privateKey.toString(), publicKey.toString(), acceptedDir);
    return keys;
  }

  @Test
  void theKidIsTheRfc7638Thumbprint() throws Exception {
    KeyPair current = generate();

    JwtKeys keys = load(current, null);

    assertEquals(thumbprint(current), keys.signingKid());
    assertEquals(1, keys.verificationJwks().size());
    assertEquals(thumbprint(current), keys.verificationJwks().getFirst().getKeyId());
  }

  @Test
  void anAbsentDirectoryAddsNoKey() throws Exception {
    JwtKeys keys = load(generate(), dir.resolve("accepted"));

    assertEquals(1, keys.publicJwks().size());
  }

  @Test
  void theAcceptedDirectoryAddsItsKeys_andDoesNotRepeatTheCurrentOne() throws Exception {
    KeyPair current = generate();
    KeyPair next = generate();
    Path accepted = dir.resolve("accepted");
    writePublic(accepted, "next.pem", next);
    writePublic(accepted, "current.pem", current);
    Files.writeString(accepted.resolve("notes.txt"), "not a key");

    JwtKeys keys = load(current, accepted);

    List<String> kids = keys.publicJwks().stream().map(JwtKeys.PublicJwk::kid).toList();
    // The current key first, each key once.
    assertEquals(List.of(thumbprint(current), thumbprint(next)), kids);
    assertEquals(thumbprint(current), keys.signingKid());
  }

  @Test
  void aSigningKeyThatNothingVerifiesIsRefused() throws Exception {
    KeyPair signing = generate();
    KeyPair other = generate();
    Path privateKey = writePrivate("privateKey.pem", signing);
    Path publicKey = writePublic(dir, "publicKey.pem", other);

    IllegalStateException e =
        assertThrows(
            IllegalStateException.class,
            () -> new JwtKeys().load(privateKey.toString(), publicKey.toString(), null));

    assertEquals("The signing key is not among the verification keys", e.getMessage());
  }

  @Test
  void aMissingKeyFailsTheStart() {
    assertThrows(
        IllegalStateException.class,
        () ->
            new JwtKeys()
                .load(
                    dir.resolve("nope.pem").toString(), dir.resolve("nope2.pem").toString(), null));
  }

  @Test
  void theJwksCarriesNoPrivateParameter() throws Exception {
    JwtKeys keys = load(generate(), null);

    JwtKeys.PublicJwk jwk = keys.publicJwks().getFirst();
    assertEquals("RSA", jwk.kty());
    assertEquals("sig", jwk.use());
    assertEquals("RS256", jwk.alg());
    assertFalse(jwk.n().isBlank());
    assertEquals("AQAB", jwk.e());
    // The record has no room for them, and the keys the verifier holds are public ones.
    Set<String> params =
        keys.verificationJwks()
            .getFirst()
            .toParams(org.jose4j.jwk.JsonWebKey.OutputControlLevel.PUBLIC_ONLY)
            .keySet();
    for (String secret : List.of("d", "p", "q", "dp", "dq", "qi")) {
      assertFalse(params.contains(secret), secret);
    }
    assertTrue(params.contains("n"));
  }
}
