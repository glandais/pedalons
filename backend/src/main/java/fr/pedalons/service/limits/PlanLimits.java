package fr.pedalons.service.limits;

import fr.pedalons.domain.team.Team;
import fr.pedalons.enums.TeamTier;
import fr.pedalons.repository.team.UserTeamRepository;
import fr.pedalons.service.security.PedalonsQueryContext;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.jspecify.annotations.Nullable;

/**
 * The one door to the plan's caps (docs/LEDGER_*.md BILL-10): every check point asks here, none
 * knows the numbers or the tiers. The monetisation's entitlements resolver will replace this class
 * without touching the check points.
 *
 * <p>Caps only: a team that is not {@code joinable} stays closed whatever its tier.
 */
@ApplicationScoped
public class PlanLimits {

  @Inject LimitsConfig config;

  @Inject UserTeamRepository userTeamRepository;

  @Inject PedalonsQueryContext pedalonsContext;

  /** From the team alone, so no query: safe to call for every row of a page. */
  public TeamLimits forTeam(Team team) {
    if (team.getTier() == TeamTier.UNLOCKED) {
      return TeamLimits.UNLIMITED;
    }
    LimitsConfig.Free free = config.free();
    return new TeamLimits(free.memberLimit(), free.teamPlannerMonthly());
  }

  /**
   * The saves of a drawn track a user may make per calendar month in the GPX tools: null — unlimited
   * — for an organizer or an administrator of an {@code UNLOCKED} team of the current domain; a
   * plain member keeps the quota, so joining an open unlocked team in one click lifts nothing
   * (docs/LEDGER_*.md BILL-13). One query.
   */
  public @Nullable Integer personalPlannerQuota(long userId) {
    return personalPlannerQuota(userId, pedalonsContext.getDomainId());
  }

  /** As {@link #personalPlannerQuota(long)}, in the given domain. */
  public @Nullable Integer personalPlannerQuota(long userId, long domainId) {
    if (userTeamRepository.existsOrganizerMembershipInTier(userId, domainId, TeamTier.UNLOCKED)) {
      return null;
    }
    return config.free().personalPlannerMonthly();
  }

  /**
   * Whether the HD recompute (altitude, surface, edges) of a route saved in this team starts at
   * once instead of after the quiet period: the {@code UNLOCKED} plan (docs/LEDGER_*.md API-236).
   * From the team alone, so no query.
   */
  public boolean immediateTrackProcessing(Team team) {
    return team.getTier() == TeamTier.UNLOCKED;
  }

  /**
   * As {@link #immediateTrackProcessing(Team)}, for a GPX-tool preview: true exactly when the user
   * has no personal planner quota, i.e. organizes or administers an {@code UNLOCKED} team of the
   * domain (BILL-13: a plain member does not count). One query.
   */
  public boolean immediateTrackProcessing(long userId, long domainId) {
    return personalPlannerQuota(userId, domainId) == null;
  }

  /**
   * Whether the weather of a ride or a trip saved in this team is planned and fetched at once,
   * instead of at the next planner pass and fetch tick: the {@code UNLOCKED} plan (docs/LEDGER_*.md
   * API-240). Apart from {@link #immediateTrackProcessing(Team)} though it answers the same today,
   * so the monetisation can sell the two separately. From the team alone, so no query.
   */
  public boolean immediateWeather(Team team) {
    return team.getTier() == TeamTier.UNLOCKED;
  }

  /**
   * As {@link #immediateWeather(Team)}, for a GPX-tool preview: true exactly when the user
   * organizes or administers an {@code UNLOCKED} team of the domain (BILL-13: a plain member does
   * not count). One query.
   */
  public boolean immediateWeather(long userId, long domainId) {
    return personalPlannerQuota(userId, domainId) == null;
  }

  /** Route calculations one user may ask for per UTC day, whatever the plan. */
  public int routerDailyPerUser() {
    return config.routerDailyPerUser();
  }

  /** Stadia Maps geocoder credits per user and UTC day, whatever the plan. */
  public int geocodeDailyCreditsPerUser() {
    return config.geocodeDailyCreditsPerUser();
  }

  /** Saves of a GPX preview asking for new weather cells per user and UTC day, whatever the plan. */
  public int previewForecastDailyPerUser() {
    return config.previewForecastDailyPerUser();
  }
}
