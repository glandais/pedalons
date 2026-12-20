package fr.pedalons.repository.route;

import static org.geolatte.geom.builder.DSL.g;
import static org.geolatte.geom.builder.DSL.point;
import static org.geolatte.geom.crs.CoordinateReferenceSystems.WGS84;

import fr.pedalons.domain.route.Route;
import fr.pedalons.dto.routes.response.BoundsDto;
import fr.pedalons.enums.EntityType;
import fr.pedalons.enums.NearType;
import fr.pedalons.enums.RouteSortBy;
import fr.pedalons.enums.SortDirection;
import fr.pedalons.enums.TeamEntityType;
import fr.pedalons.infrastructure.geom.TileUtils;
import fr.pedalons.repository.common.TeamEntityRepository;
import fr.pedalons.repository.query.PedalonsQuery;
import fr.pedalons.repository.tag.TagFilter;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.persistence.TypedQuery;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.geolatte.geom.G2D;
import org.geolatte.geom.Point;
import org.jspecify.annotations.Nullable;

@ApplicationScoped
public class RouteRepository implements TeamEntityRepository<Route, RouteQuery> {
  private static final int DEFAULT_NEAR_RADIUS = 25000;

  /**
   * Beyond this the filter selects everything anyway, so an unbounded radius only buys a full-table
   * {@code st_distancesphere}, which is not indexable as written. Same cap as {@code AdRepository}.
   */
  private static final double MAX_NEAR_RADIUS = 500_000;

  private static final byte[] EMPTY_TILE = new byte[0];

  /**
   * Walks the tracks rather than the routes, so the geometry is at hand, but still binds {@code te}
   * to the route: the visibility clauses apply unchanged. {@code route_mvt} is an aggregate (see
   * {@code PedalonsFunctionContributor}), hence no ordering.
   */
  private static final QueryShape MVT_SHAPE =
      new QueryShape(
          "route_mvt(gt.geometry, :z, :x, :y, te.slug, te.name, te.team.slug, te.distance,"
              + " te.elevationGain)",
          "GpxTrack gt join gt.route te",
          false);

  /**
   * The team route heat tile (docs/LEDGER_*.md API-216): walks the tracks like {@link #MVT_SHAPE},
   * each feature weighted by {@link RouteRideCount}, whose weights are joined once: a route nothing
   * rode has no row there, and so no feature. An aggregate as well, hence no ordering.
   */
  private static final QueryShape HEAT_SHAPE =
      new QueryShape(
          "route_heat_mvt(gt.geometry, :z, :x, :y, te.slug, te.name, " + RouteRideCount.COUNT + ")",
          "GpxTrack gt join gt.route te" + RouteRideCount.join("te"),
          false);

  /**
   * The extent of the matching routes, as {@code [minLon, minLat, maxLon, maxLat]}. Walks the
   * tracks like {@link #MVT_SHAPE}, and aggregates over the bounding box PostGIS keeps in each
   * geometry's header (see {@code PedalonsFunctionContributor}), hence no ordering.
   */
  private static final QueryShape BOUNDS_SHAPE =
      new QueryShape(
          "min(st_xmin(gt.geometry)), min(st_ymin(gt.geometry)), max(st_xmax(gt.geometry)),"
              + " max(st_ymax(gt.geometry))",
          "GpxTrack gt join gt.route te",
          false);

  @Override
  public TeamEntityType getEntityType() {
    return TeamEntityType.ROUTE;
  }

  /**
   * Renders the routes matching {@code query} as a Mapbox vector tile.
   *
   * @return the protobuf layer, or an empty array when no route intersects the tile
   */
  public byte[] mvtTile(RouteQuery query, int z, int x, int y) {
    if (query.minRole() != null && query.userId() == null) {
      // An anonymous visitor belongs to no team, and the anonymous query shape has no UserTeam
      // join to filter on — as in find().
      return EMPTY_TILE;
    }
    PedalonsQuery pedalonsQuery = getPedalonsQuery(query, true, MVT_SHAPE);
    pedalonsQuery
        .and(
            "st_intersects(gt.geometry, :tileEnvelope) = true",
            Map.of("tileEnvelope", TileUtils.tileEnvelope4326(z, x, y)))
        .addParam("z", z)
        .addParam("x", x)
        .addParam("y", y);

    TypedQuery<byte[]> typedQuery =
        getEntityManager().createQuery(pedalonsQuery.getStringQuery(), byte[].class);
    pedalonsQuery.getParams().forEach(typedQuery::setParameter);

    // Aggregating over zero rows still yields one row, holding an empty tile.
    List<byte[]> result = typedQuery.getResultList();
    byte[] tile = result.isEmpty() ? null : result.getFirst();
    return tile == null ? EMPTY_TILE : tile;
  }

  /**
   * Renders the routes matching {@code query} that have been ridden as the {@code heat} layer of a
   * Mapbox vector tile, each track carrying {@code rides}, the number of rides and trips that rode
   * its route before {@code now} (see {@link RouteRideCount}). A route nothing rode is left out:
   * the ordinary tile already draws it.
   *
   * <p><strong>In a transaction, and planned with its actual values</strong> ({@code
   * plan_cache_mode = force_custom_plan}, for this transaction only). From its fifth execution on a
   * connection the driver prepares the statement on the server, and PostgreSQL then settles on a
   * generic plan: not knowing the tile, it expects one track, walks the spatial index first and
   * joins the weights by a nested loop without an index — every track of the tile × every ridden
   * route. Measured at 842 ms against 200 ms planned with the values, and far worse on a larger
   * database (docs/research/2026-12-20-mesure-tuile-chaleur-reecriture.md). Do not drop the
   * setting without running {@code HeatTileBench} again.
   *
   * @return the protobuf layer, or an empty array when no ridden route intersects the tile
   * @throws IllegalArgumentException when {@code query} is not scoped to exactly one team: the
   *     weights are computed for one team, and a wrong tile is worse than an error
   */
  @Transactional
  public byte[] heatTile(RouteQuery query, int z, int x, int y, Instant now) {
    Set<Long> teamIds = query.teamIds();
    if (teamIds == null || teamIds.size() != 1) {
      throw new IllegalArgumentException("The route heat tile is computed for exactly one team");
    }
    Long teamId = teamIds.iterator().next();
    if (query.minRole() != null && query.userId() == null) {
      // As in mvtTile(): an anonymous visitor belongs to no team.
      return EMPTY_TILE;
    }
    PedalonsQuery pedalonsQuery = getPedalonsQuery(query, true, HEAT_SHAPE);
    pedalonsQuery
        .and(
            "st_intersects(gt.geometry, :tileEnvelope) = true",
            Map.of("tileEnvelope", TileUtils.tileEnvelope4326(z, x, y)))
        .addParam("z", z)
        .addParam("x", x)
        .addParam("y", y);
    RouteRideCount.params(teamId, now).forEach(pedalonsQuery::addParam);

    // `set local` lasts until the end of the transaction; executeUpdate refuses to run outside one,
    // so the setting can never leak onto a pooled connection nor be silently skipped.
    getEntityManager()
        .createNativeQuery("set local plan_cache_mode = force_custom_plan")
        .executeUpdate();
    TypedQuery<byte[]> typedQuery =
        getEntityManager().createQuery(pedalonsQuery.getStringQuery(), byte[].class);
    pedalonsQuery.getParams().forEach(typedQuery::setParameter);

    // Aggregating over zero rows still yields one row, holding an empty tile.
    List<byte[]> result = typedQuery.getResultList();
    byte[] tile = result.isEmpty() ? null : result.getFirst();
    return tile == null ? EMPTY_TILE : tile;
  }

  /**
   * The bounding box enclosing every route matching {@code query}, subject to the same visibility
   * rules as {@link #mvtTile}.
   *
   * @return the extent, or {@code null} when no route matches
   */
  public @Nullable BoundsDto bounds(RouteQuery query) {
    if (query.minRole() != null && query.userId() == null) {
      // An anonymous visitor belongs to no team, and the anonymous query shape has no UserTeam
      // join to filter on — as in mvtTile().
      return null;
    }
    PedalonsQuery pedalonsQuery = getPedalonsQuery(query, true, BOUNDS_SHAPE);

    TypedQuery<Object[]> typedQuery =
        getEntityManager().createQuery(pedalonsQuery.getStringQuery(), Object[].class);
    pedalonsQuery.getParams().forEach(typedQuery::setParameter);

    // Aggregating over zero rows still yields one row, whose four corners are all null.
    List<Object[]> result = typedQuery.getResultList();
    Object[] corners = result.isEmpty() ? null : result.getFirst();
    if (corners == null || corners[0] == null) {
      return null;
    }
    return new BoundsDto(
        (Double) corners[0], (Double) corners[1], (Double) corners[2], (Double) corners[3]);
  }

  /**
   * When the latest live ride using each of these routes leaves; routes no ride uses are omitted.
   * One query, none for an empty list (docs/LEDGER_*.md API-232).
   *
   * @param exceptRide the slug of a ride of the route's team that does not count, or null — the
   *     ride sheet leaves out the ride it fills in (docs/LEDGER_*.md WEB-260)
   */
  public Map<Long, Instant> findLastUses(
      Long domainId, Collection<Long> routeIds, @Nullable String exceptRide) {
    if (routeIds.isEmpty()) {
      return Map.of();
    }
    TypedQuery<Object[]> query =
        getEntityManager()
            .createQuery(
                "select rt.id, "
                    + RouteLastUse.of("rt", exceptRide != null)
                    + " from Route rt where rt.id in (:ids) and rt.team.domain.id = :domainId",
                Object[].class)
            .setParameter("ids", routeIds)
            .setParameter("domainId", domainId);
    if (exceptRide != null) {
      query.setParameter(RouteLastUse.EXCEPT_RIDE_PARAM, exceptRide);
    }
    List<Object[]> rows = query.getResultList();
    Map<Long, Instant> result = new HashMap<>();
    for (Object[] row : rows) {
      if (row[1] != null) {
        result.put((Long) row[0], (Instant) row[1]);
      }
    }
    return result;
  }

  @Override
  public EntityType getAllEntityType() {
    return EntityType.ROUTE;
  }

  @Override
  public PedalonsQuery andSpecific(PedalonsQuery pedalonsQuery, RouteQuery query) {
    // Routes enabled filter
    pedalonsQuery = pedalonsQuery.and("te.team.enableRoutes = true", Map.of());

    // Distance range filter
    if (query.minDistance() != null) {
      pedalonsQuery =
          pedalonsQuery.and(
              "te.distance >= :minDistance", Map.of("minDistance", query.minDistance()));
    }
    if (query.maxDistance() != null) {
      pedalonsQuery =
          pedalonsQuery.and(
              "te.distance <= :maxDistance", Map.of("maxDistance", query.maxDistance()));
    }

    // Elevation gain range filter
    if (query.minElevationGain() != null) {
      pedalonsQuery =
          pedalonsQuery.and(
              "te.elevationGain >= :minElevationGain",
              Map.of("minElevationGain", query.minElevationGain()));
    }
    if (query.maxElevationGain() != null) {
      pedalonsQuery =
          pedalonsQuery.and(
              "te.elevationGain <= :maxElevationGain",
              Map.of("maxElevationGain", query.maxElevationGain()));
    }

    // Hilliness preset filter
    if (query.hilliness() != null && query.hilliness().getMinMetersPerKm() != null) {
      pedalonsQuery =
          pedalonsQuery.and(
              "te.hilliness >= :minHilliness",
              Map.of("minHilliness", (double) query.hilliness().getMinMetersPerKm()));
    }
    if (query.hilliness() != null && query.hilliness().getMaxMetersPerKm() != null) {
      pedalonsQuery =
          pedalonsQuery.and(
              "te.hilliness < :maxHilliness",
              Map.of("maxHilliness", (double) query.hilliness().getMaxMetersPerKm()));
    }

    // Surface type filter: any of the values asked (« gravel ou mixte », docs/LEDGER_*.md API-232)
    if (query.surfaceTypes() != null && !query.surfaceTypes().isEmpty()) {
      pedalonsQuery =
          pedalonsQuery.and(
              "te.surfaceType in :surfaceTypes",
              Map.of("surfaceTypes", java.util.Set.copyOf(query.surfaceTypes())));
    }

    // Wind direction filter
    if (query.windDirection() != null) {
      pedalonsQuery =
          pedalonsQuery.and(
              "te.windDirection = :windDirection", Map.of("windDirection", query.windDirection()));
    }

    // Geographic proximity filter
    if (query.nearLat() != null && query.nearLon() != null) {
      Point<G2D> nearPoint = point(WGS84, g(query.nearLon(), query.nearLat()));
      double radius = query.nearRadius() != null ? query.nearRadius() : DEFAULT_NEAR_RADIUS;
      radius = Math.min(radius, MAX_NEAR_RADIUS);
      NearType nearType = query.nearType() != null ? query.nearType() : NearType.START_OR_END;

      String geoClause =
          switch (nearType) {
            case START -> "st_distancesphere(te.start, :nearPoint) <= :nearRadius";
            case END -> "st_distancesphere(te.end, :nearPoint) <= :nearRadius";
            case START_OR_END ->
                "(st_distancesphere(te.start, :nearPoint) <= :nearRadius OR"
                    + " st_distancesphere(te.end, :nearPoint) <= :nearRadius)";
          };
      pedalonsQuery =
          pedalonsQuery.and(geoClause, Map.of("nearPoint", nearPoint, "nearRadius", radius));
    }

    Set<Long> tagIds = query.tagIds();
    if (tagIds != null) {
      pedalonsQuery = TagFilter.andTaggedWithAny(pedalonsQuery, "te", tagIds);
    }

    // Custom sorting
    if (query.sortBy() != null) {
      SortDirection dir = query.sortDir() != null ? query.sortDir() : SortDirection.DESC;
      // The route id ends the key, in the same direction: two routes of one distance must come
      // back in one fixed order, or offset pagination repeats one and skips the other.
      String d = dir.name().toLowerCase();
      String exceptRide = query.lastUsedExceptRide();
      boolean lastUsed = query.sortBy() == RouteSortBy.LAST_USED;
      String key =
          lastUsed
              // Never used first when descending, last when ascending (docs/LEDGER_*.md API-232).
              ? RouteLastUse.of("te", exceptRide != null)
                  + " "
                  + d
                  + (dir == SortDirection.DESC ? " nulls first" : " nulls last")
              : query.sortBy().getField() + " " + d;
      String orderClause = key + ", te.id " + d;
      pedalonsQuery =
          lastUsed && exceptRide != null
              // The ride being filled in does not count (docs/LEDGER_*.md WEB-260).
              ? pedalonsQuery.order(orderClause, Map.of(RouteLastUse.EXCEPT_RIDE_PARAM, exceptRide))
              : pedalonsQuery.order(orderClause);
    }

    return pedalonsQuery;
  }

  @Override
  public RouteQuery getQuerySlug(
      Long domainId,
      Long teamId,
      @Nullable Long userId,
      String slug,
      boolean includeDeleted,
      boolean platformAdmin) {
    return RouteQuery.builder()
        .domainId(domainId)
        .teamIds(Set.of(teamId))
        .userId(userId)
        .slug(slug)
        .includeDeleted(includeDeleted)
        .platformAdmin(platformAdmin)
        .build();
  }

  @Override
  public RouteQuery getQueryId(
      Long domainId,
      Long teamId,
      @Nullable Long userId,
      Long id,
      boolean includeDeleted,
      boolean platformAdmin) {
    return RouteQuery.builder()
        .domainId(domainId)
        .teamIds(Set.of(teamId))
        .userId(userId)
        .id(id)
        .includeDeleted(includeDeleted)
        .platformAdmin(platformAdmin)
        .build();
  }

  /** Routes a user created, for the GDPR data export. */
  public List<Route> findByCreator(Long domainId, Long userId) {
    return list("createdBy.id = ?2 and team.domain.id = ?1 order by createdAt", domainId, userId);
  }

  /**
   * Every route of {@code slugs} the caller may read, in one query — the bulk detail endpoint's
   * backing fetch.
   *
   * <p>Reuses the exact shape {@link #findOne} would use for a single slug ({@code list=false}):
   * same visibility clauses, same fetch-joined team, only the {@code slug = } equality is widened
   * to an {@code IN}. A slug that is unknown, deleted (unless {@code includeDeleted}), or whose
   * route the caller may not read per those clauses simply does not come back — the caller cannot
   * tell the three apart, which is the point: a bulk fetch has no single "not found" to report.
   */
  public List<Route> findByTeamAndSlugs(
      Long domainId,
      Long teamId,
      @Nullable Long userId,
      Set<String> slugs,
      boolean includeDeleted,
      boolean platformAdmin) {
    if (slugs.isEmpty()) {
      return List.of();
    }
    RouteQuery query =
        RouteQuery.builder()
            .domainId(domainId)
            .teamIds(Set.of(teamId))
            .userId(userId)
            .includeDeleted(includeDeleted)
            .platformAdmin(platformAdmin)
            .build();
    QueryShape singleEntityShape =
        new QueryShape("te", getEntityType().getTypeName() + " te left join fetch te.team", true);
    return findAll(
        getPedalonsQuery(query, false, singleEntityShape)
            .and("te.slug IN (:slugs)", Map.of("slugs", slugs)));
  }

  /**
   * The routes of {@code ids} the caller may read, not deleted — the parents of a page of variants
   * (docs/LEDGER_*.md API-246). {@code visibility} carries the caller and the teams of the page, as
   * the listing that asks does; one query for the whole page. Always the <b>list</b> visibility,
   * also for the detail and the bulk: a public variant must not publish the slug of an unlisted
   * or team-only parent to someone outside the team, though that parent is readable by link.
   */
  public List<Route> findLineageParents(RouteQuery visibility, Set<Long> ids) {
    if (ids.isEmpty()) {
      return List.of();
    }
    QueryShape shape =
        new QueryShape("te", getEntityType().getTypeName() + " te left join fetch te.team", true);
    return findAll(
        getPedalonsQuery(visibility, true, shape).and("te.id IN (:ids)", Map.of("ids", ids)));
  }

  /**
   * Marks the routes {@code ids} of the team as made for the ride, those not made for one yet: the
   * first link is never rewritten. A native update, so the route's version and {@code updated_at}
   * stay as they are (docs/LEDGER_*.md API-246). Returns how many were marked.
   */
  public int markCreatedForRide(Long rideId, Long teamId, Collection<Long> ids) {
    if (ids.isEmpty()) {
      return 0;
    }
    return getEntityManager()
        .createNativeStatement(
            """
            update team_entities
               set created_for_ride_id = :ride
             where id in (:ids) and team_id = :team and entity_type = 2
               and created_for_ride_id is null and created_for_trip_id is null
            """)
        .setParameter("ride", rideId)
        .setParameter("team", teamId)
        .setParameter("ids", ids)
        .execute();
  }

  /** The same for a trip (docs/LEDGER_*.md API-301): a route made for a ride or a trip keeps it. */
  public int markCreatedForTrip(Long tripId, Long teamId, Collection<Long> ids) {
    if (ids.isEmpty()) {
      return 0;
    }
    return getEntityManager()
        .createNativeStatement(
            """
            update team_entities
               set created_for_trip_id = :trip
             where id in (:ids) and team_id = :team and entity_type = 2
               and created_for_ride_id is null and created_for_trip_id is null
            """)
        .setParameter("trip", tripId)
        .setParameter("team", teamId)
        .setParameter("ids", ids)
        .execute();
  }

  /**
   * Makes the live variants of {@code fromId} listed by slug variants of {@code newId} instead, their
   * shared length capped at {@code keptM} (the realigned copy replaces its source in the sheet).
   * One native update; returns how many were taken over (docs/LEDGER_*.md API-246).
   */
  public int takeOverVariants(
      Long newId,
      @Nullable Long newParentId,
      Long fromId,
      Long teamId,
      Collection<String> variantSlugs,
      float keptM) {
    if (variantSlugs.isEmpty()) {
      return 0;
    }
    return getEntityManager()
        .createNativeStatement(
            """
            update team_entities
               set derived_from_id = :new, shared_with_parent_m = least(shared_with_parent_m, :kept)
             where team_id = :team and entity_type = 2 and deleted = false
               and slug in (:slugs) and derived_from_id = :from and id <> :new and id <> :parent
            """)
        .setParameter("new", newId)
        // The copy's own parent is never made its child: a 2-cycle from a hand-made request
        .setParameter("parent", newParentId == null ? newId : newParentId)
        .setParameter("from", fromId)
        .setParameter("team", teamId)
        .setParameter("slugs", variantSlugs)
        .setParameter("kept", keptM)
        .execute();
  }

  /** The route's own lineage no longer holds (its track was replaced): forgets its parent. */
  public void clearLineage(Long routeId) {
    getEntityManager()
        .createNativeStatement(
            """
            update team_entities
               set derived_from_id = null, shared_with_parent_m = null
             where id = :id and (derived_from_id is not null or shared_with_parent_m is not null)
            """)
        .setParameter("id", routeId)
        .execute();
  }
}
