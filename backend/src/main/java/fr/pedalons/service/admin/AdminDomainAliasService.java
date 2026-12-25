package fr.pedalons.service.admin;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.common.exception.NotFoundException;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.platform.DomainAlias;
import fr.pedalons.domain.team.Team;
import fr.pedalons.dto.admin.AdminDomainAliasDto;
import fr.pedalons.dto.admin.CreateDomainAliasRequest;
import fr.pedalons.dto.admin.UpdateDomainAliasRequest;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthAuthorizationCodeRepository;
import fr.pedalons.repository.platform.DomainAliasRepository;
import fr.pedalons.repository.platform.DomainRepository;
import fr.pedalons.repository.team.TeamRepository;
import fr.pedalons.service.auth.AliasUrls;
import fr.pedalons.service.auth.CentralSignInService;
import fr.pedalons.service.security.annotation.Admin;
import io.quarkus.logging.Log;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.util.List;
import java.util.Optional;

@ApplicationScoped
public class AdminDomainAliasService {

  @Inject DomainRepository domainRepository;

  @Inject DomainAliasRepository domainAliasRepository;

  @Inject TeamRepository teamRepository;

  @Inject Hostnames hostnames;

  @Inject AuthSessionRepository authSessionRepository;

  @Inject OAuthAuthorizationCodeRepository authorizationCodeRepository;

  @Admin
  public List<AdminDomainAliasDto> listAliases(String domainId) {
    Domain domain = findDomain(domainId);
    return domainAliasRepository.listByDomain(domain.getId()).stream()
        .map(AdminDomainAliasDto::from)
        .toList();
  }

  @Admin
  @Transactional
  public AdminDomainAliasDto createAlias(String domainId, CreateDomainAliasRequest request) {
    Domain domain = findDomain(domainId);
    String hostname = hostnames.normalize(request.hostname());
    assertBaseUrlNamesHost(hostname, request.baseUrl());
    hostnames.assertAvailable(hostname);
    Team team = findTeamInDomain(domain, request.teamSlug());

    Optional<DomainAlias> deleted = domainAliasRepository.findDeletedByHostname(hostname);
    if (deleted.isPresent()) {
      return AdminDomainAliasDto.from(recreate(deleted.get(), domain, team, request));
    }

    DomainAlias alias = new DomainAlias(hostname, domain, team, request.name(), request.baseUrl());
    alias.setAndroidFingerprints(request.androidFingerprints());
    domainAliasRepository.persist(alias);
    return AdminDomainAliasDto.from(alias);
  }

  /**
   * A deleted alias keeps its unique hostname, so creating the name again takes its row over, with
   * nothing left of its former settings (docs/LEDGER_*.md API-326). Its id lives again, and with it
   * the client {@code alias:<id>}: what a callback in flight opened after the deletion is revoked
   * here, as on re-enabling.
   */
  private DomainAlias recreate(
      DomainAlias alias, Domain domain, Team team, CreateDomainAliasRequest request) {
    alias.setDomain(domain);
    alias.setPinnedTeam(team);
    alias.setName(request.name());
    alias.setBaseUrl(request.baseUrl());
    alias.setAndroidFingerprints(request.androidFingerprints());
    alias.setDeleted(false);
    alias.setActive(true);
    domainAliasRepository.persist(alias);
    endCentralSignIn(alias);
    return alias;
  }

  @Admin
  @Transactional
  public AdminDomainAliasDto updateAlias(
      String domainId, String aliasId, UpdateDomainAliasRequest request) {
    Domain domain = findDomain(domainId);
    DomainAlias alias = findAliasInDomain(domain, aliasId);
    assertBaseUrlNamesHost(alias.getHostname(), request.baseUrl());
    Team team = findTeamInDomain(domain, request.teamSlug());

    alias.setPinnedTeam(team);
    alias.setName(request.name());
    alias.setBaseUrl(request.baseUrl());
    alias.setAndroidFingerprints(request.androidFingerprints());
    domainAliasRepository.persist(alias);
    return AdminDomainAliasDto.from(alias);
  }

  @Admin
  @Transactional
  public AdminDomainAliasDto toggleAliasActive(String domainId, String aliasId) {
    Domain domain = findDomain(domainId);
    DomainAlias alias = findAliasInDomain(domain, aliasId);
    alias.setActive(!alias.isActive());
    domainAliasRepository.persist(alias);
    // On re-enabling too: a callback in flight while it was disabled does not lock the alias, so
    // its session may have escaped the first revocation (docs/LEDGER_*.md API-269, review).
    endCentralSignIn(alias);
    return AdminDomainAliasDto.from(alias);
  }

  @Admin
  @Transactional
  public void deleteAlias(String domainId, String aliasId) {
    Domain domain = findDomain(domainId);
    DomainAlias alias = findAliasInDomain(domain, aliasId);
    alias.setDeleted(true);
    alias.setActive(false);
    domainAliasRepository.persist(alias);
    endCentralSignIn(alias);
  }

  /**
   * Whatever opened through the alias's central sign-in ends with it: its sessions are revoked (their
   * access tokens stop working at once, they are bound to the alias) and its pending codes deleted.
   * Re-enabling revokes again and brings nothing back (docs/LEDGER_*.md API-269).
   */
  private void endCentralSignIn(DomainAlias alias) {
    int sessions = authSessionRepository.revokeByAlias(alias.getId());
    long codes =
        authorizationCodeRepository.deleteByClientId(
            CentralSignInService.CLIENT_PREFIX + TsidUtils.toString(alias.getId()));
    Log.infof(
        "Alias %s toggled, deleted or recreated: %d sessions revoked, %d codes deleted",
        TsidUtils.toString(alias.getId()), sessions, codes);
  }

  /** The base URL must name exactly the alias's own host: a code only ever goes there. */
  private void assertBaseUrlNamesHost(String hostname, String baseUrl) {
    if (AliasUrls.origin(hostname, baseUrl).isEmpty()) {
      throw new BadRequestException(ErrorCode.DOMAIN_ALIAS_BASE_URL_INVALID);
    }
  }

  private Team findTeamInDomain(Domain domain, String teamSlug) {
    return teamRepository
        .findBySlugAndDomain(domain.getId(), teamSlug)
        .orElseThrow(() -> new NotFoundException(ErrorCode.TEAM_NOT_FOUND));
  }

  private Domain findDomain(String domainId) {
    Long id = TsidUtils.toLong(domainId);
    return domainRepository
        .find("id = ?1 and deleted = false", id)
        .firstResultOptional()
        .orElseThrow(() -> new NotFoundException(ErrorCode.DOMAIN_NOT_FOUND));
  }

  private DomainAlias findAliasInDomain(Domain domain, String aliasId) {
    Long id = TsidUtils.toLong(aliasId);
    DomainAlias alias =
        domainAliasRepository
            .findByIdOptional(id)
            .orElseThrow(() -> new NotFoundException(ErrorCode.DOMAIN_ALIAS_NOT_FOUND));
    if (!alias.getDomain().getId().equals(domain.getId())) {
      throw new NotFoundException(ErrorCode.DOMAIN_ALIAS_NOT_FOUND);
    }
    return alias;
  }
}
