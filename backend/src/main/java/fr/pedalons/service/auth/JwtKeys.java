package fr.pedalons.service.auth;

import io.quarkus.runtime.Startup;
import io.smallrye.jwt.util.KeyUtils;
import io.smallrye.jwt.util.ResourceUtils;
import jakarta.annotation.PostConstruct;
import jakarta.enterprise.context.ApplicationScoped;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.interfaces.RSAPrivateCrtKey;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.RSAPublicKeySpec;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jose4j.jwk.JsonWebKey;
import org.jose4j.jwk.RsaJsonWebKey;
import org.jose4j.lang.JoseException;
import org.jspecify.annotations.Nullable;

/**
 * The keys access tokens are signed and verified with (docs/LEDGER_*.md API-268): the current pair
 * ({@code privateKey.pem}, {@code publicKey.pem}), plus the public keys of an optional directory
 * ({@code accepted/}) that a rotation fills. Each key is named by its RFC 7638 thumbprint, which is
 * the {@code kid} of the tokens it signs and of the JWKS.
 *
 * <p>The locations are read as SmallRye reads them ({@code file:}, classpath or relative path).
 * Read at startup: a missing or unreadable key fails the start, so the deployment rolls back.
 */
@ApplicationScoped
@Startup
public class JwtKeys {

  /** How long a client may keep the JWKS; a rotation waits twice this before it signs. */
  public static final int JWKS_MAX_AGE_SECONDS = 300;

  /** A public key as the JWKS lists it (RFC 7517). */
  public record PublicJwk(String kty, String use, String alg, String kid, String n, String e) {}

  @ConfigProperty(name = "smallrye.jwt.sign.key.location")
  String signingKeyLocation;

  @ConfigProperty(name = "mp.jwt.verify.publickey.location")
  String verificationKeyLocation;

  @ConfigProperty(name = "pedalons.auth.jwt.accepted-keys-dir")
  Optional<String> acceptedKeysDir;

  private PrivateKey signingKey;
  private String signingKid;
  private List<RsaJsonWebKey> verificationKeys;

  @PostConstruct
  void init() {
    load(signingKeyLocation, verificationKeyLocation, acceptedKeysDir.map(Path::of).orElse(null));
  }

  void load(String signing, String verification, @Nullable Path acceptedDir) {
    try {
      PrivateKey privateKey = KeyUtils.decodePrivateKey(ResourceUtils.readResource(signing));
      if (!(privateKey instanceof RSAPrivateCrtKey crt)) {
        throw new IllegalStateException("The signing key is not an RSA private key");
      }
      PublicKey derived =
          KeyFactory.getInstance("RSA")
              .generatePublic(new RSAPublicKeySpec(crt.getModulus(), crt.getPublicExponent()));
      String derivedKid = kidOf(derived);

      Map<String, RsaJsonWebKey> keys = new LinkedHashMap<>();
      addKey(keys, KeyUtils.decodePublicKey(ResourceUtils.readResource(verification)));
      if (acceptedDir != null && Files.isDirectory(acceptedDir)) {
        List<Path> pems;
        try (Stream<Path> files = Files.list(acceptedDir)) {
          pems = files.filter(p -> p.getFileName().toString().endsWith(".pem")).sorted().toList();
        }
        for (Path pem : pems) {
          addKey(keys, KeyUtils.decodePublicKey(Files.readString(pem)));
        }
      }

      if (!keys.containsKey(derivedKid)) {
        throw new IllegalStateException("The signing key is not among the verification keys");
      }
      this.signingKey = privateKey;
      this.signingKid = derivedKid;
      this.verificationKeys = new ArrayList<>(keys.values());
    } catch (IOException | GeneralSecurityException | JoseException e) {
      throw new IllegalStateException("The JWT keys cannot be read: " + e.getMessage(), e);
    }
  }

  private static void addKey(Map<String, RsaJsonWebKey> keys, PublicKey publicKey)
      throws JoseException {
    if (!(publicKey instanceof RSAPublicKey rsa)) {
      throw new IllegalStateException("A verification key is not an RSA public key");
    }
    String kid = kidOf(rsa);
    if (keys.containsKey(kid)) {
      return;
    }
    RsaJsonWebKey jwk = new RsaJsonWebKey(rsa);
    jwk.setKeyId(kid);
    jwk.setUse("sig");
    jwk.setAlgorithm("RS256");
    keys.put(kid, jwk);
  }

  /** The RFC 7638 thumbprint (SHA-256) of the key, base64url without padding. */
  private static String kidOf(PublicKey publicKey) throws JoseException {
    return new RsaJsonWebKey((RSAPublicKey) publicKey)
        .calculateBase64urlEncodedThumbprint("SHA-256");
  }

  public PrivateKey signingKey() {
    return signingKey;
  }

  public String signingKid() {
    return signingKid;
  }

  /** The keys a token may be verified with, the current one first. */
  public List<JsonWebKey> verificationJwks() {
    return List.copyOf(verificationKeys);
  }

  /** The same keys as the JWKS publishes them: public parameters only. */
  public List<PublicJwk> publicJwks() {
    return verificationKeys.stream()
        .map(key -> {
          Map<String, Object> params = key.toParams(JsonWebKey.OutputControlLevel.PUBLIC_ONLY);
          return new PublicJwk(
              "RSA",
              "sig",
              "RS256",
              key.getKeyId(),
              (String) params.get(RsaJsonWebKey.MODULUS_MEMBER_NAME),
              (String) params.get(RsaJsonWebKey.EXPONENT_MEMBER_NAME));
        })
        .toList();
  }
}
