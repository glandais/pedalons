package fr.pedalons.service.ride;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.ride.RideParticipation;
import fr.pedalons.domain.team.Team;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.rides.request.RollCallMark;
import fr.pedalons.dto.rides.request.RollCallRequest;
import fr.pedalons.dto.rides.response.RollCallDto;
import fr.pedalons.dto.rides.response.RollCallPersonDto;
import fr.pedalons.dto.rides.response.RollCallWindowDto;
import fr.pedalons.dto.users.response.PublicUserDto;
import fr.pedalons.enums.ActionType;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.infrastructure.exception.NotFoundException;
import fr.pedalons.repository.ride.RideGroupRepository;
import fr.pedalons.repository.ride.RideParticipationRepository;
import fr.pedalons.service.common.CallerRoles;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.CheckAccess;
import fr.pedalons.service.team.TeamService;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.eclipse.microprofile.config.inject.ConfigProperty;

/**
 * Who was there when a group left (docs/LEDGER_*.md API-348). Read and written only by who may
 * call the roll: the organizers, or the group's capitaine on their own group. Who ticked is not
 * kept, no event nor notification is sent, and nothing is logged.
 */
@ApplicationScoped
public class RollCallService {

  @Inject TeamService teamService;
  @Inject RideService rideService;
  @Inject PedalonsQueryContext pedalonsContext;
  @Inject RideGroupRepository rideGroupRepository;
  @Inject RideParticipationRepository participationRepository;

  // Both durations are written in the privacy policy and in the help centre.
  @ConfigProperty(name = "pedalons.rides.roll-call.opens-before")
  Duration opensBefore;

  @ConfigProperty(name = "pedalons.rides.roll-call.retention-days")
  int retentionDays;

  /** When the group's roll call is open: from {@code opensAt}, up to {@code closesAt} excluded. */
  public RollCallWindowDto window(RideGroup group) {
    return new RollCallWindowDto(
        group.getStartAt().minus(opensBefore), group.getStartAt().plus(retention()));
  }

  public Duration opensBefore() {
    return opensBefore;
  }

  public Duration retention() {
    return Duration.ofDays(retentionDays);
  }

  /**
   * The windows of the ride's groups the caller may call, for the ride detail: from roles already
   * resolved, no query. Empty for an application or a device.
   */
  public Map<Long, RollCallWindowDto> windows(Ride ride, CallerRoles caller) {
    Team team = ride.getTeam();
    if (!takesRollCalls(team, ride) || caller.userId() == null || pedalonsContext.isDelegated()) {
      return Map.of();
    }
    Map<Long, RollCallWindowDto> windows = new HashMap<>();
    TeamRole role = caller.roleIn(team.getId());
    for (RideGroup group : ride.getGroups()) {
      if (caller.platformAdmin()
          || RideAccessChecker.canLeadGroup(team, role, caller.userId(), group)) {
        windows.put(group.getId(), window(group));
      }
    }
    return windows;
  }

  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.READ)
  public RollCallDto get(String teamSlug, String rideSlug, Long groupId) {
    return read(openGroup(teamSlug, rideSlug, groupId));
  }

  @Transactional
  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.READ)
  public RollCallDto mark(String teamSlug, String rideSlug, Long groupId, RollCallRequest request) {
    RideGroup group = openGroup(teamSlug, rideSlug, groupId);
    Map<Long, Boolean> marks = new HashMap<>();
    for (RollCallMark mark : request.marks()) {
      if (marks.put(TsidUtils.toLong(mark.userId()), mark.present()) != null) {
        throw new BadRequestException();
      }
    }
    Instant opensAt = window(group).opensAt();
    Instant now = Instant.now();
    // Someone no longer registered is ignored: the list read again below shows it.
    // All the named rows at once, before the two updates: taken one batch after the other, two
    // opposite batches would each hold what the other waits for.
    participationRepository.lockRegistrations(groupId, marks.keySet());
    participationRepository.markPresent(groupId, ids(marks, true), now, opensAt);
    participationRepository.markAbsent(groupId, ids(marks, false));
    // The group after its registrations, the order in which a ride update removes it, so the two
    // cannot deadlock. A removal under way has been waited for, and the group is then gone.
    if (!rideGroupRepository.lockForKeyShare(groupId)) {
      throw new NotFoundException(EntityType.RIDE_GROUP, groupId);
    }
    // The bulk updates went past the persistence context.
    participationRepository.getEntityManager().clear();
    return read(group);
  }

  /** The group, once it exists (404), the caller may call it (403) and it is open (409). */
  private RideGroup openGroup(String teamSlug, String rideSlug, Long groupId) {
    Team team = teamService.getTeam(teamSlug);
    Ride ride = rideService.findBySlug(team, rideSlug);
    RideGroup group =
        rideGroupRepository
            .findByIdAndRide(groupId, ride.getId())
            .orElseThrow(() -> new NotFoundException(EntityType.RIDE_GROUP, groupId));
    if (!pedalonsContext.isPlatformAdmin()
        && !RideAccessChecker.canLeadGroup(
            team, pedalonsContext.teamRole(team.getId()), pedalonsContext.getUserId(), group)) {
      throw new ForbiddenException();
    }
    RollCallWindowDto window = window(group);
    Instant now = Instant.now();
    if (!takesRollCalls(team, ride)
        || now.isBefore(window.opensAt())
        || !now.isBefore(window.closesAt())) {
      throw new ConflictException(ErrorCode.ROLL_CALL_CLOSED);
    }
    return group;
  }

  /** The team wants them, and the ride is published and not in the bin. */
  private static boolean takesRollCalls(Team team, Ride ride) {
    return team.isEnableRollCall() && ride.getStatus() == Status.PUBLISHED && !ride.isDeleted();
  }

  private RollCallDto read(RideGroup group) {
    RollCallWindowDto window = window(group);
    List<RideParticipation> rows = participationRepository.findRollCall(group.getId());
    List<RollCallPersonDto> people =
        rows.stream()
            .map(p ->
                new RollCallPersonDto(
                    PublicUserDto.from(p.getUser()), isPresent(p, window.opensAt())))
            .toList();
    int present = (int) people.stream().filter(RollCallPersonDto::present).count();
    return new RollCallDto(people, present, window.closesAt());
  }

  /** A tick older than the opening was made for another date: the ride was moved since. */
  private static boolean isPresent(RideParticipation participation, Instant opensAt) {
    Instant presentAt = participation.getPresentAt();
    return presentAt != null && !presentAt.isBefore(opensAt);
  }

  private static List<Long> ids(Map<Long, Boolean> marks, boolean present) {
    return marks.entrySet().stream()
        .filter(e -> e.getValue() == present)
        .map(Map.Entry::getKey)
        .toList();
  }
}
