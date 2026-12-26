package fr.pedalons.service.ride;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.common.exception.ForbiddenException;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.ride.RideGroupStory;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.rides.request.RideStoryRequest;
import fr.pedalons.dto.rides.response.RideGroupStoryDto;
import fr.pedalons.dto.rides.response.RideStoriesResponse;
import fr.pedalons.dto.rides.response.RideStoryDto;
import fr.pedalons.dto.users.response.PublicUserDto;
import fr.pedalons.enums.ActionType;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.infrastructure.exception.NotFoundException;
import fr.pedalons.infrastructure.hibernate.AdvisoryLock;
import fr.pedalons.repository.moderation.UserBlockRepository;
import fr.pedalons.repository.ride.RideGroupRepository;
import fr.pedalons.repository.ride.RideGroupStoryRepository;
import fr.pedalons.service.change.ChangeNature;
import fr.pedalons.service.change.ChangeType;
import fr.pedalons.service.change.ContentChanges;
import fr.pedalons.service.common.MemberNamesVisibility;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.CheckAccess;
import fr.pedalons.service.team.TeamService;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * After the ride: who came and how it went, per group (docs/LEDGER_*.md API-347). Read by the
 * team's members only; written by the organizers, or by a group's capitaine on their own group. No
 * notification, and no text in a log.
 */
@ApplicationScoped
public class RideStoryService {

  @Inject TeamService teamService;
  @Inject RideService rideService;
  @Inject PedalonsQueryContext pedalonsContext;
  @Inject MemberNamesVisibility memberNamesVisibility;
  @Inject RideGroupRepository rideGroupRepository;
  @Inject RideGroupStoryRepository storyRepository;
  @Inject UserBlockRepository userBlockRepository;
  @Inject AdvisoryLock advisoryLock;
  @Inject ContentChanges contentChanges;

  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.READ)
  public RideStoriesResponse list(String teamSlug, String rideSlug) {
    Team team = teamService.getTeam(teamSlug);
    Ride ride = rideService.findBySlug(team, rideSlug);
    if (!memberNamesVisibility.canSeeNames(team.getId())) {
      throw new ForbiddenException();
    }
    if (!isTold(team, ride)) {
      return new RideStoriesResponse(List.of());
    }
    User caller = pedalonsContext.getUser();
    Map<Long, RideGroupStory> stories =
        storyRepository.findByRide(ride.getId()).stream()
            .collect(Collectors.toMap(s -> s.getRideGroup().getId(), Function.identity()));
    Set<Long> blocked =
        stories.isEmpty() ? Set.of() : userBlockRepository.findBlockedIds(caller.getId());

    Instant now = Instant.now();
    List<RideGroup> left =
        ride.getGroups().stream()
            .filter(group -> group.hasLeft(now))
            .sorted(Comparator.comparingInt(RideGroup::getSortOrder))
            .toList();
    List<RideGroupStoryDto> groups = new ArrayList<>();
    for (RideGroup group : left) {
      boolean canEdit = canWrite(team, caller, group);
      RideGroupStory story = stories.get(group.getId());
      // A blocked person's text is left out, except for who may replace it: they would otherwise
      // overwrite it unseen.
      if (story != null && !canEdit && blocked.contains(story.getLastEditor().getId())) {
        story = null;
      }
      if (story != null || canEdit) {
        groups.add(toDto(group, canEdit, story, caller));
      }
    }
    return new RideStoriesResponse(groups);
  }

  @Transactional
  @CheckAccess(entityType = EntityType.RIDE, action = ActionType.READ)
  public RideGroupStoryDto save(
      String teamSlug, String rideSlug, Long groupId, RideStoryRequest request) {
    Team team = teamService.getTeam(teamSlug);
    Ride ride = rideService.findBySlug(team, rideSlug);
    RideGroup group =
        rideGroupRepository
            .findByIdAndRide(groupId, ride.getId())
            .orElseThrow(() -> new NotFoundException(EntityType.RIDE_GROUP, groupId));
    User caller = pedalonsContext.getUser();
    if (!canWrite(team, caller, group)) {
      throw new ForbiddenException();
    }
    if (!isTold(team, ride) || !group.hasLeft(Instant.now())) {
      throw new ConflictException(ErrorCode.RIDE_STORY_CLOSED);
    }

    // Held to the commit: a ride update removing the group waits, and one already under way is
    // waited for. A key share lock bumps no version.
    if (!rideGroupRepository.lockForKeyShare(groupId)) {
      throw new NotFoundException(EntityType.RIDE_GROUP, groupId);
    }
    // Taken before the row is read: two first writes cannot both see none.
    advisoryLock.lockUntilEndOfTransaction("ride-story:" + groupId);
    RideGroupStory story = storyRepository.findByGroup(groupId).orElse(null);
    // Left by a release that did not know the table: nobody reads it, so it is not there.
    if (story != null && (story.getCreatedBy().isDeleted() || story.getLastEditor().isDeleted())) {
      storyRepository.delete(story);
      storyRepository.flush();
      story = null;
    }
    if (!Objects.equals(story == null ? null : story.getVersion(), request.expectedVersion())) {
      throw new ConflictException(ErrorCode.RIDE_STORY_CONFLICT);
    }

    String turnout = stripToNull(request.turnout());
    String text = stripToNull(request.text());
    if (turnout == null && text == null) {
      if (story == null) {
        return toDto(group, true, null, caller);
      }
      storyRepository.delete(story);
      story = null;
    } else {
      if (story == null) {
        story = new RideGroupStory(caller, group);
        // Never a version this group had before: a text emptied then written again would
        // otherwise start over, and a stale expectedVersion would overwrite it unseen.
        story.setVersion(System.currentTimeMillis());
      }
      story.setTurnout(turnout);
      story.setText(text);
      story.setLastEditor(caller);
      User leader = group.effectiveLeader();
      story.setWrittenAsLeader(leader != null && leader.getId().equals(caller.getId()));
      storyRepository.persist(story);
    }
    // The response carries the stored version and date.
    storyRepository.flush();
    contentChanges.emit(ChangeType.RIDE, ride.getId(), ChangeNature.STORY);
    return toDto(group, true, story, caller);
  }

  /** Whether this ride takes texts at all: published, not in the bin, and the team wants them. */
  private static boolean isTold(Team team, Ride ride) {
    return team.isEnableRideStories() && ride.getStatus() == Status.PUBLISHED && !ride.isDeleted();
  }

  private boolean canWrite(Team team, User caller, RideGroup group) {
    if (pedalonsContext.isPlatformAdmin()) {
      return true;
    }
    TeamRole role = pedalonsContext.teamRole(team.getId());
    return RideAccessChecker.canLeadGroup(team, role, caller.getId(), group);
  }

  private static RideGroupStoryDto toDto(
      RideGroup group, boolean canEdit, @Nullable RideGroupStory story, User caller) {
    RideStoryDto dto =
        story == null
            ? null
            : new RideStoryDto(
                story.getTurnout(),
                story.getText(),
                PublicUserDto.from(story.getLastEditor()),
                story.isWrittenAsLeader(),
                !story.getLastEditor().getId().equals(caller.getId()),
                story.getUpdatedAt(),
                story.getVersion());
    return new RideGroupStoryDto(TsidUtils.toString(group.getId()), canEdit, dto);
  }

  private static @Nullable String stripToNull(@Nullable String value) {
    if (value == null) {
      return null;
    }
    String stripped = value.strip();
    return stripped.isEmpty() ? null : stripped;
  }
}
