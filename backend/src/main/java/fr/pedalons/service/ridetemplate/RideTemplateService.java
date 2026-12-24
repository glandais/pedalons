package fr.pedalons.service.ridetemplate;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.domain.place.Place;
import fr.pedalons.domain.ridetemplate.RideTemplate;
import fr.pedalons.domain.ridetemplate.RideTemplateGroup;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.common.PedalonsPage;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.ridetemplates.request.RideTemplateGroupRequest;
import fr.pedalons.dto.ridetemplates.request.RideTemplateRequest;
import fr.pedalons.dto.ridetemplates.response.RideTemplateDto;
import fr.pedalons.dto.ridetemplates.response.RideTemplateListResponse;
import fr.pedalons.dto.tags.response.ContentTags;
import fr.pedalons.enums.ActionType;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.exception.NotFoundException;
import fr.pedalons.repository.place.PlaceRepository;
import fr.pedalons.repository.ridetemplate.RideTemplateGroupRepository;
import fr.pedalons.repository.ridetemplate.RideTemplateRepository;
import fr.pedalons.service.common.ContentVisibilityRules;
import fr.pedalons.service.common.RouteVisibilityCompatibility;
import fr.pedalons.service.common.SlugService;
import fr.pedalons.service.ride.GroupLeaders;
import fr.pedalons.service.ride.RideAccessChecker;
import fr.pedalons.service.route.RouteService;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.CheckAccess;
import fr.pedalons.service.tag.TagLookup;
import fr.pedalons.service.tag.TagService;
import fr.pedalons.service.team.TeamService;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

@ApplicationScoped
public class RideTemplateService {

  @Inject RideTemplateRepository templateRepository;

  @Inject RideTemplateGroupRepository groupRepository;

  @Inject SlugService slugService;

  @Inject PedalonsQueryContext pedalonsContext;

  @Inject TeamService teamService;

  @Inject TagService tagService;

  @Inject TagLookup tagLookup;

  @Inject PlaceRepository placeRepository;

  /** The visibility rule shared with every other content type (docs/LEDGER_*.md API-176). */
  @Inject ContentVisibilityRules contentVisibilityRules;

  @Inject RouteService routeService;

  @Inject RouteVisibilityCompatibility routeVisibilityCompatibility;

  @Inject GroupLeaders groupLeaders;

  @Inject RideTemplateGroupLinks groupLinks;

  @CheckAccess(entityType = EntityType.RIDE_TEMPLATE, action = ActionType.LIST)
  public RideTemplateListResponse listTemplates(
      String teamSlug, @Nullable String search, int page, int size) {
    Team team = teamService.getTeam(teamSlug);
    if (!RideAccessChecker.isEnabled(team)) {
      // Rides (or routes) switched off: the module has no templates to show, as the other lists
      // answer (docs/LEDGER_*.md API-290).
      return new RideTemplateListResponse(List.of(), 0, page, size);
    }
    PedalonsPage<RideTemplate> templates =
        templateRepository.findByTeam(team.getId(), search, page, size);
    // One query for the tags of the whole page, none for an empty one.
    ContentTags tags =
        tagLookup.forTemplates(templates.items().stream().map(RideTemplate::getId).toList());
    RideTemplateGroupLinks.Links links = groupLinks.resolve(team, templates.items());
    var dtos = templates.items().stream().map(t -> RideTemplateDto.from(t, tags, links)).toList();
    return new RideTemplateListResponse(dtos, templates.total(), page, size);
  }

  @CheckAccess(entityType = EntityType.RIDE_TEMPLATE, action = ActionType.READ)
  public RideTemplateDto getTemplate(String teamSlug, String templateSlug) {
    Team team = teamService.getTeam(teamSlug);
    RideTemplate template =
        templateRepository
            .findByTeamAndSlug(team.getId(), templateSlug)
            .orElseThrow(() -> new NotFoundException(EntityType.RIDE_TEMPLATE, templateSlug));

    return toDto(template);
  }

  @Transactional
  @CheckAccess(entityType = EntityType.RIDE_TEMPLATE, action = ActionType.CREATE)
  public RideTemplateDto createTemplate(String teamSlug, RideTemplateRequest request) {
    Team team = teamService.getTeam(teamSlug);
    User creator = pedalonsContext.getUser();
    Visibility visibility = request.visibility();
    contentVisibilityRules.requireAllowed(team, EntityType.RIDE_TEMPLATE, visibility);
    // Everything named is looked up and checked before anything is written.
    List<GroupLink> links = resolveLinks(teamSlug, team, request);
    Place start = getPlace(request.startPlaceId(), team);
    Place end = getPlace(request.endPlaceId(), team);

    // Generate slug from name, ensure unique within team. RideTemplate is a plain BaseEntity, not
    // a TeamEntity, so it has no TeamEntityType and can never be a SlugService.RESERVED_SLUGS key
    // — the reserved-slug check the TeamEntityType-aware overload adds does not apply here.
    Long teamId = team.getId();
    String slug =
        slugService.generateSlug(
            request.name(),
            SlugService.RIDE_TEMPLATE_FALLBACK,
            s -> templateRepository.existsByTeamAndSlug(teamId, s));

    RideTemplate template =
        new RideTemplate(
            creator, team, request.name(), slug, request.markdown(), visibility, request.status());
    template.setNextNumber(request.nextNumber());
    template.setStart(start);
    template.setEnd(end);

    templateRepository.persistAndFlush(template);

    int sortOrder = 0;
    for (RideTemplateGroupRequest groupRequest : request.groups()) {
      createTemplateGroup(creator, template, groupRequest, links.get(sortOrder), sortOrder);
      sortOrder++;
    }
    tagService.replaceTemplateTags(template, request.tagIds());

    return toDto(template);
  }

  private void createTemplateGroup(
      User user,
      RideTemplate template,
      RideTemplateGroupRequest groupRequest,
      GroupLink link,
      int sortOrder) {
    RideTemplateGroup group = new RideTemplateGroup(user, template, groupRequest.name());
    group.setTime(groupRequest.time());
    group.setAverageSpeed(groupRequest.averageSpeed());
    // Ignored, stored value kept, when the team switched sizes off (docs/LEDGER_*.md API-237).
    if (template.getTeam().isEnableGroupCapacity()) {
      group.setMaxParticipants(groupRequest.maxParticipants());
    }
    group.setPractice(groupRequest.practice());
    group.setSortOrder(sortOrder);
    group.setRoute(link.route());
    group.setLeader(link.leader());
    template.addGroup(group);
    groupRepository.persist(group);
  }

  @Transactional
  @CheckAccess(entityType = EntityType.RIDE_TEMPLATE, action = ActionType.UPDATE)
  public RideTemplateDto updateTemplate(
      String teamSlug, String templateSlug, RideTemplateRequest request) {
    Team team = teamService.getTeam(teamSlug);
    User user = pedalonsContext.getUser();
    // Locked before the routes, the order a programme of rides takes (RideTemplateRepository.lock).
    RideTemplate template =
        templateRepository
            .findByTeamAndSlugForUpdate(team.getId(), templateSlug)
            .orElseThrow(() -> new NotFoundException(EntityType.RIDE_TEMPLATE, templateSlug));

    contentVisibilityRules.requireAllowed(team, EntityType.RIDE_TEMPLATE, request.visibility());

    // Groups are matched by id; one sent without an id is new, with no route nor leader to keep.
    Map<Long, RideTemplateGroup> orphanedGroups =
        template.getGroups().stream()
            .collect(Collectors.toMap(RideTemplateGroup::getId, Function.identity()));
    List<@Nullable RideTemplateGroup> existingGroups = new ArrayList<>();
    for (RideTemplateGroupRequest groupRequest : request.groups()) {
      Long groupId = TsidUtils.toLongNullable(groupRequest.id());
      RideTemplateGroup existingGroup = groupId == null ? null : orphanedGroups.remove(groupId);
      if (groupId != null && existingGroup == null) {
        throw new NotFoundException(EntityType.RIDE_TEMPLATE_GROUP, groupRequest.id());
      }
      existingGroups.add(existingGroup);
    }
    // Every route and leader named, before anything changes.
    List<GroupLink> links = resolveLinks(teamSlug, team, request);
    Place start = getPlace(request.startPlaceId(), team);
    Place end = getPlace(request.endPlaceId(), team);

    template.setName(request.name());
    template.setMarkdown(request.markdown());
    template.setVisibility(request.visibility());
    template.setStatus(request.status());
    template.setNextNumber(request.nextNumber());
    template.setStart(start);
    template.setEnd(end);

    // Never empty a collection with orphanRemoval to refill it: any query in between flushes and
    // deletes every group for good. The groups stay in place and only the unclaimed ones leave,
    // once (as RideService.updateRide does).
    int sortOrder = 0;
    for (RideTemplateGroupRequest groupRequest : request.groups()) {
      RideTemplateGroup existingGroup = existingGroups.get(sortOrder);
      GroupLink link = links.get(sortOrder);
      if (existingGroup == null) {
        createTemplateGroup(user, template, groupRequest, link, sortOrder);
      } else {
        existingGroup.setName(groupRequest.name());
        existingGroup.setTime(groupRequest.time());
        existingGroup.setAverageSpeed(groupRequest.averageSpeed());
        if (team.isEnableGroupCapacity()) {
          existingGroup.setMaxParticipants(groupRequest.maxParticipants());
        }
        existingGroup.setPractice(groupRequest.practice());
        existingGroup.setSortOrder(sortOrder);
        // Absent means unchanged: a client that knows neither field must not erase them.
        if (link.route() != null || Boolean.TRUE.equals(groupRequest.clearRoute())) {
          existingGroup.setRoute(link.route());
        }
        if (team.isEnableGroupLeader()
            && (link.leader() != null || Boolean.TRUE.equals(groupRequest.clearLeader()))) {
          existingGroup.setLeader(link.leader());
        }
      }
      sortOrder++;
    }
    template.getGroups().removeAll(orphanedGroups.values());

    tagService.replaceTemplateTags(template, request.tagIds());
    templateRepository.persist(template);

    return toDto(template);
  }

  /** What one group of a request names, looked up and checked. */
  private record GroupLink(@Nullable Route route, @Nullable User leader) {}

  /**
   * The route and the leader each group of the request names, in its order (docs/LEDGER_*.md
   * API-339), with the checks a ride group goes through: a live route of the team, fitting the
   * template's visibility or raised to it with {@code alignVisibility}, and a member of the team.
   * Only the routes named are checked: one already stored is judged when read.
   */
  private List<GroupLink> resolveLinks(String teamSlug, Team team, RideTemplateRequest request) {
    boolean leaders = team.isEnableGroupLeader();
    for (RideTemplateGroupRequest group : request.groups()) {
      if ((group.routeSlug() != null && Boolean.TRUE.equals(group.clearRoute()))
          || (leaders && group.leaderId() != null && Boolean.TRUE.equals(group.clearLeader()))) {
        throw new BusinessException(ErrorCode.BAD_REQUEST);
      }
    }

    Map<String, Route> routes = new LinkedHashMap<>();
    for (RideTemplateGroupRequest group : request.groups()) {
      String slug = group.routeSlug();
      if (slug != null && !routes.containsKey(slug)) {
        Route route = routeService.get(teamSlug, slug);
        // An administrator is shown deleted routes too.
        if (route.isDeleted()) {
          throw new NotFoundException(EntityType.ROUTE, slug);
        }
        routes.put(slug, route);
      }
    }
    routeVisibilityCompatibility.fitRoutes(
        team, request.visibility(), routes.values(), request.alignsVisibility());

    List<GroupLink> links = new ArrayList<>();
    for (RideTemplateGroupRequest group : request.groups()) {
      links.add(
          new GroupLink(
              group.routeSlug() == null ? null : routes.get(group.routeSlug()),
              leaders ? groupLeaders.resolve(team.getId(), null, group.leaderId()) : null));
    }
    return links;
  }

  private @Nullable Place getPlace(@Nullable String placeId, Team team) {
    if (placeId == null) {
      return null;
    }
    return placeRepository
        .findByIdAndTeam(TsidUtils.toLong(placeId), team.getId())
        .orElseThrow(() -> new NotFoundException(EntityType.PLACE, placeId));
  }

  private RideTemplateDto toDto(RideTemplate template) {
    return RideTemplateDto.from(
        template,
        tagLookup.forTemplates(List.of(template.getId())),
        groupLinks.resolve(template.getTeam(), List.of(template)));
  }

  @Transactional
  @CheckAccess(entityType = EntityType.RIDE_TEMPLATE, action = ActionType.DELETE)
  public void deleteTemplate(String teamSlug, String templateSlug) {
    Team team = teamService.getTeam(teamSlug);
    RideTemplate template =
        templateRepository
            .findByTeamAndSlug(team.getId(), templateSlug)
            .orElseThrow(() -> new NotFoundException(EntityType.RIDE_TEMPLATE, templateSlug));
    templateRepository.delete(template);
  }
}
