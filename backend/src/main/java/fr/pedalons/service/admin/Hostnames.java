package fr.pedalons.service.admin;

import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.repository.platform.DomainAliasRepository;
import fr.pedalons.repository.platform.DomainRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * The hostname a platform admin types for a site or for a team's own domain. {@code DomainResolver}
 * looks it up in lower case and without a port, among both: any other form is a site nobody can
 * reach, and a name held twice hides one of the two (docs/LEDGER_*.md API-328).
 */
@ApplicationScoped
class Hostnames {

  /** Dot-separated labels of letters, digits and inner hyphens: no scheme, port, path or space. */
  private static final Pattern HOSTNAME =
      Pattern.compile("[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*");

  @Inject DomainRepository domainRepository;
  @Inject DomainAliasRepository domainAliasRepository;

  /** As {@code DomainResolver} will look it up: no surrounding space, lower case. */
  String normalize(String hostname) {
    return hostname.trim().toLowerCase(Locale.ROOT);
  }

  /** Refuses a normalised name that is not a hostname: it could never match a request's host. */
  void assertValid(String hostname) {
    if (!HOSTNAME.matcher(hostname).matches()) {
      throw new BadRequestException(ErrorCode.BAD_REQUEST);
    }
  }

  /** Refuses a normalised name already held by a site, deactivated or not, or by an alias. */
  void assertAvailable(String hostname) {
    if (domainRepository.existsByDomain(hostname)
        || domainAliasRepository.existsByHostname(hostname)) {
      throw new ConflictException(ErrorCode.DOMAIN_ALIAS_HOSTNAME_EXISTS);
    }
  }
}
