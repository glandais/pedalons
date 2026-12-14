package fr.pedalons.service.place;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.place.Place;
import fr.pedalons.domain.team.Team;
import fr.pedalons.dto.common.PedalonsPage;
import fr.pedalons.dto.places.request.PlaceRequest;
import fr.pedalons.dto.places.response.PlaceListResponse;
import fr.pedalons.dto.places.response.TeamPlaceDto;
import fr.pedalons.enums.ActionType;
import fr.pedalons.enums.EntityType;
import fr.pedalons.infrastructure.exception.NotFoundException;
import fr.pedalons.repository.place.PlaceRepository;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.CheckAccess;
import fr.pedalons.service.team.TeamService;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.util.List;
import org.jspecify.annotations.Nullable;

@ApplicationScoped
public class PlaceService {

  @Inject PlaceRepository placeRepository;

  @Inject PedalonsQueryContext pedalonsContext;

  @Inject TeamService teamService;

  @CheckAccess(entityType = EntityType.PLACE, action = ActionType.LIST)
  public PlaceListResponse listPlaces(
      String teamSlug, int page, int size, String search, boolean filterStart, boolean filterEnd) {
    Long teamId = teamService.getTeam(teamSlug).getId();
    PedalonsPage<Place> places =
        placeRepository.findByTeam(teamId, page, size, search, filterStart, filterEnd);
    List<TeamPlaceDto> dtos = places.items().stream().map(TeamPlaceDto::from).toList();

    return new PlaceListResponse(dtos, places.total(), page, size);
  }

  @CheckAccess(entityType = EntityType.PLACE, action = ActionType.READ)
  public TeamPlaceDto getPlace(String teamSlug, String placeId) {
    Long teamId = teamService.getTeam(teamSlug).getId();
    Place place =
        placeRepository
            .findByIdAndTeam(TsidUtils.toLong(placeId), teamId)
            .orElseThrow(() -> new NotFoundException(EntityType.PLACE, placeId));

    return TeamPlaceDto.from(place);
  }

  @CheckAccess(entityType = EntityType.PLACE, action = ActionType.CREATE)
  @Transactional
  public TeamPlaceDto createPlace(String teamSlug, PlaceRequest request) {
    var team = teamService.getTeam(teamSlug);
    var user = pedalonsContext.getUser();
    Place place = new Place(user, team, request.name(), request.startPlace(), request.endPlace());
    updatePlaceFromRequest(place, request);

    placeRepository.persistAndFlush(place);

    return TeamPlaceDto.from(place);
  }

  @CheckAccess(entityType = EntityType.PLACE, action = ActionType.UPDATE)
  @Transactional
  public TeamPlaceDto updatePlace(String teamSlug, String placeId, PlaceRequest request) {
    Long teamId = teamService.getTeam(teamSlug).getId();
    Place place =
        placeRepository
            .findByIdAndTeam(TsidUtils.toLong(placeId), teamId)
            .orElseThrow(() -> new NotFoundException(EntityType.PLACE, placeId));

    updatePlaceFromRequest(place, request);
    placeRepository.persist(place);

    return TeamPlaceDto.from(place);
  }

  @CheckAccess(entityType = EntityType.PLACE, action = ActionType.DELETE)
  @Transactional
  public void deletePlace(String teamSlug, String placeId) {
    Team team = teamService.getTeam(teamSlug);
    Place place =
        placeRepository
            .findByIdAndTeam(TsidUtils.toLong(placeId), team.getId())
            .orElseThrow(() -> new NotFoundException(EntityType.PLACE, placeId));

    // The team is in this session and may name the place as a default (docs/LEDGER_*.md API-234):
    // left as is, the flush would find it pointing at a deleted place. The foreign key's ON DELETE
    // SET NULL covers every other row; this one Hibernate would write back.
    if (isPlace(team.getDefaultStartPlace(), place)) {
      team.setDefaultStartPlace(null);
    }
    if (isPlace(team.getDefaultEndPlace(), place)) {
      team.setDefaultEndPlace(null);
    }
    placeRepository.delete(place);
  }

  /** By id: a LAZY proxy answers {@code getId()} without being loaded. */
  private static boolean isPlace(@Nullable Place reference, Place place) {
    return reference != null && place.getId().equals(reference.getId());
  }

  private void updatePlaceFromRequest(Place place, PlaceRequest request) {
    place.setName(request.name());
    place.setAddress(request.address());
    place.setLink(request.link());
    place.setStartPlace(request.startPlace());
    place.setEndPlace(request.endPlace());
    place.setGeometry(request.geometry());
    // PUT replaces the place, except the notes: absent (null) leaves them unchanged so that a
    // client older than 21.1.0 never erases them; blank clears them.
    String notes = request.notes();
    if (notes != null) {
      String stripped = notes.strip();
      place.setNotes(stripped.isEmpty() ? null : stripped);
    }
  }
}
