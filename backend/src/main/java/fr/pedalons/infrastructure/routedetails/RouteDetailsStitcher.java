package fr.pedalons.infrastructure.routedetails;

import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse.Edge;
import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse.NamedFeature;
import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse.OutputPoint;
import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse.Quality;
import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse.Segment;
import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse.Structure;
import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse.Summary;
import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse.TerrainRange;
import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse.Warning;
import fr.pedalons.infrastructure.routedetails.RouteSlicer.Slice;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.JsonNodeFactory;
import tools.jackson.databind.node.ObjectNode;

/**
 * Puts the answers of the slices of a route back into one answer, as if a single call had been
 * made (plan §3.1, docs/LEDGER_*.md API-150). Pure.
 *
 * <p><b>Anchors.</b> Each slice answers for its core, from the sent point {@code coreFrom} to the
 * sent point {@code coreTo} ({@link RouteSlicer}); both are input points, which every answer in
 * {@code input_with_breakpoints} carries. Their {@code d_m}, {@code gain_cum_m} and {@code
 * loss_cum_m} in the slice's own answer are the anchors: a slice's values are moved by what the
 * previous cores added up to, measured on the service's own distances. Nothing is recomputed on
 * Pédalons' side, so no drift between the two measures can build up along 600 km.
 *
 * <ul>
 *   <li>points: a slice keeps the points of its core — the input point {@code coreFrom} and every
 *       point up to, not including, {@code coreTo}, which the next slice keeps (the last slice keeps
 *       it). Indices count the whole sent line;
 *   <li>D+ and D−: the sum over the cores of the cumul's difference at the anchors. Not exactly the
 *       gain of one call (the hysteresis restarts at each anchor), a gap the contract states;
 *   <li>segments, structures, terrain ranges, ranged warnings: cut to the core and moved; equal
 *       neighbours across a boundary are merged, so a bridge cut by a slice comes out whole. A
 *       warning without a range is kept once;
 *   <li>edges (api 1.7): cut to the core like the segments, their offsets, geometry and cumulative
 *       gains cut with them (linearly, on the traversed length); the two halves of an edge a
 *       boundary cut, with the same nodes and offsets that meet, come out as one edge, whose
 *       typology survives where both halves agree;
 *   <li>named features (api 1.18): the ones whose {@code d_m} falls in the core, moved like the
 *       points; the same OSM object met on either side of a boundary, within {@link
 *       #NAMED_DEDUPE_M} along the track, comes out once (the closest to the track), while two
 *       passages of an out-and-back stay two. Their {@code d_m} is only kept for that and for
 *       diagnosis: the climbs are matched to them by position (docs/LEDGER_*.md API-281);
 *   <li>{@code quality.structure_correction}: per structure type, the most telling status of the
 *       slices ({@code disabled}, then {@code unavailable}, {@code partial}, {@code applied}, {@code
 *       none_found}); its {@code counts} and {@code counts_by_source} are counted again on the
 *       stitched structures, which a bridge on a boundary or in an overlap enters once;
 *   <li>summary: length, gain and loss from the anchors, elevation bounds from the kept points
 *       (the overlaps would widen the slices' own), terrain lengths from the stitched ranges.
 * </ul>
 */
public final class RouteDetailsStitcher {
  private static final Logger LOG = Logger.getLogger(RouteDetailsStitcher.class);

  /** Two boundaries closer than this are the same: the anchors are exact up to rounding. */
  static final double JOIN_TOLERANCE_M = 0.01;

  /** Two halves of an edge meet when the offset one ends at and the other starts at are this close. */
  static final double OFFSET_TOLERANCE_M = 2.0;

  /** An edge is complete when its offsets are within this of 0 and of its length. */
  static final double COMPLETE_TOLERANCE_M = 0.05;

  /** The same object met twice within this along the track is one passage (a boundary's overlap). */
  static final double NAMED_DEDUPE_M = 1000;

  private RouteDetailsStitcher() {}

  /**
   * One answer for {@code slices}, with their {@code responses} in the same order. A single slice
   * that covers the whole line is returned as is.
   *
   * @throws IllegalStateException when a sliced answer has no {@code points}: the anchors are there
   *     (the gateway always asks for the elevation section when it slices)
   */
  public static RouteDetailsResponse stitch(
      List<Slice> slices, List<RouteDetailsResponse> responses) {
    if (slices.size() != responses.size() || slices.isEmpty()) {
      throw new IllegalArgumentException("one response per slice");
    }
    if (slices.size() == 1 && slices.getFirst().from() == 0) {
      return responses.getFirst();
    }
    List<OutputPoint> points = new ArrayList<>();
    List<Segment> segments = new ArrayList<>();
    List<Edge> edges = new ArrayList<>();
    boolean anyEdges = false;
    boolean edgesFailed = false;
    List<NamedFeature> named = new ArrayList<>();
    boolean anyNamed = false;
    boolean namedFailed = false;
    List<Structure> structures = new ArrayList<>();
    List<TerrainRange> terrain = new ArrayList<>();
    List<Warning> warnings = new ArrayList<>();
    boolean anySegments = false;
    boolean anySummary = false;
    boolean partial = false;
    List<JsonNode> structureCorrections = new ArrayList<>();
    double offsetM = 0;
    double offsetGain = 0;
    double offsetLoss = 0;
    for (int k = 0; k < slices.size(); k++) {
      Slice slice = slices.get(k);
      RouteDetailsResponse r = responses.get(k);
      boolean last = k == slices.size() - 1;
      List<OutputPoint> own = r.points();
      if (own == null || own.isEmpty()) {
        throw new IllegalStateException("a sliced answer without points cannot be stitched");
      }
      OutputPoint from = anchor(own, slice.coreFrom() - slice.from());
      OutputPoint to = anchor(own, slice.coreTo() - slice.from());
      double fromM = from.dM();
      double toM = to.dM();
      double shift = offsetM - fromM;

      for (OutputPoint p : own) {
        int index = slice.from() + p.index();
        if (index < slice.coreFrom() || index > slice.coreTo()) {
          continue;
        }
        if (index == slice.coreTo() && !last) {
          continue;
        }
        points.add(
            new OutputPoint(
                p.dM() + shift,
                index,
                p.origin(),
                p.reasons(),
                p.lat(),
                p.lon(),
                p.ele(),
                p.eleSmoothed(),
                p.eleMethod(),
                offsetGain + p.gainCumM() - from.gainCumM(),
                offsetLoss + p.lossCumM() - from.lossCumM()));
      }

      if (r.segments() != null) {
        anySegments = true;
        for (Segment s : r.segments()) {
          double a = Math.max(fromM, s.fromM());
          double b = Math.min(toM, s.toM());
          if (b <= a) {
            continue;
          }
          Segment moved =
              new Segment(
                  a + shift,
                  b + shift,
                  clamp(slice.from() + s.fromIndex(), slice.coreFrom(), slice.coreTo()),
                  clamp(slice.from() + s.toIndex(), slice.coreFrom(), slice.coreTo()),
                  s.structure(),
                  s.structureSource(),
                  s.surface(),
                  s.wayKind(),
                  s.matched(),
                  s.unmatchedReason(),
                  s.roadClass());
          appendSegment(segments, moved);
        }
      }

      if (r.edges() != null && !edgesFailed) {
        try {
          anyEdges = true;
          for (Edge e : r.edges()) {
            Edge moved =
                clipEdge(
                    e,
                    slice,
                    fromM,
                    toM,
                    shift,
                    offsetGain - from.gainCumM(),
                    offsetLoss - from.lossCumM());
            if (moved != null) {
              appendEdge(edges, moved);
            }
          }
        } catch (RuntimeException ex) {
          LOG.error("edges could not be stitched, dropped (profile kept)", ex);
          edgesFailed = true;
          edges.clear();
        }
      }

      if (r.namedFeatures() != null && !namedFailed) {
        try {
          anyNamed = true;
          for (NamedFeature f : r.namedFeatures()) {
            if (f.dM() >= fromM && (f.dM() < toM || (last && f.dM() <= toM))) {
              appendNamed(named, withD(f, f.dM() + shift));
            }
          }
        } catch (RuntimeException ex) {
          LOG.error("named features could not be stitched, dropped (profile kept)", ex);
          namedFailed = true;
          named.clear();
        }
      }

      Summary summary = r.summary();
      if (summary != null) {
        anySummary = true;
        if (summary.structures() != null) {
          for (Structure s : summary.structures()) {
            double a = Math.max(fromM, s.fromM());
            double b = Math.min(toM, s.toM());
            if (b > a) {
              appendStructure(
                  structures,
                  new Structure(
                      s.kind(), a + shift, b + shift, b - a, s.structureSource(), s.method()));
            }
          }
        }
      }

      Quality quality = r.quality();
      if (quality != null) {
        if (quality.terrain() != null) {
          for (TerrainRange t : quality.terrain()) {
            double a = Math.max(fromM, t.fromM());
            double b = Math.min(toM, t.toM());
            if (b > a) {
              appendTerrain(
                  terrain,
                  new TerrainRange(
                      a + shift, b + shift, t.origin(), t.measured(), t.fallbackAfterError()));
            }
          }
        }
        if (quality.warnings() != null) {
          for (Warning w : quality.warnings()) {
            Warning moved = clipWarning(w, fromM, toM, shift);
            if (moved != null) {
              appendWarning(warnings, moved);
            }
          }
        }
        if (quality.structureCorrection() != null) {
          structureCorrections.add(quality.structureCorrection());
        }
      }
      partial |= r.isPartial();

      offsetM += toM - fromM;
      offsetGain += to.gainCumM() - from.gainCumM();
      offsetLoss += to.lossCumM() - from.lossCumM();
    }

    Summary summary = null;
    if (anySummary) {
      Double eleMin = null;
      Double eleMax = null;
      for (OutputPoint p : points) {
        if (p.ele() != null) {
          eleMin = eleMin == null ? p.ele() : Math.min(eleMin, p.ele());
          eleMax = eleMax == null ? p.ele() : Math.max(eleMax, p.ele());
        }
      }
      Map<String, Double> terrainM = new LinkedHashMap<>();
      for (TerrainRange t : terrain) {
        if (t.origin() != null) {
          terrainM.merge(t.origin(), t.toM() - t.fromM(), Double::sum);
        }
      }
      summary =
          new Summary(
              offsetM, offsetGain, offsetLoss, eleMin, eleMax, List.copyOf(structures), terrainM);
    }
    RouteDetailsResponse first = responses.getFirst();
    return new RouteDetailsResponse(
        first.meta(),
        partial ? RouteDetailsResponse.STATUS_PARTIAL : first.status(),
        List.copyOf(points),
        anySegments ? List.copyOf(segments) : null,
        summary,
        new Quality(
            List.copyOf(terrain),
            List.copyOf(warnings),
            combineStructureCorrection(structureCorrections, anySummary ? structures : null)),
        anyEdges && !edgesFailed ? List.copyOf(edges) : null,
        edgesFailed,
        anyNamed && !namedFailed ? sortedByD(named) : null);
  }

  private static List<NamedFeature> sortedByD(List<NamedFeature> named) {
    List<NamedFeature> sorted = new ArrayList<>(named);
    sorted.sort(java.util.Comparator.comparingDouble(NamedFeature::dM));
    return List.copyOf(sorted);
  }

  private static NamedFeature withD(NamedFeature f, double dM) {
    return new NamedFeature(
        f.type(),
        f.name(),
        f.nameFr(),
        f.ele(),
        f.eleDem(),
        f.eleDemOrigin(),
        f.osmType(),
        f.osmId(),
        f.wikidata(),
        f.lat(),
        f.lon(),
        dM,
        f.offsetM(),
        f.onWay(),
        f.onRoute());
  }

  /**
   * {@code f} added, unless the same OSM object is already there within {@link #NAMED_DEDUPE_M}
   * along the track (the overlap of two slices): the one closest to the track stays.
   */
  private static void appendNamed(List<NamedFeature> out, NamedFeature f) {
    for (int i = 0; i < out.size(); i++) {
      NamedFeature kept = out.get(i);
      if (kept.osmId() == f.osmId()
          && Objects.equals(kept.osmType(), f.osmType())
          && Math.abs(kept.dM() - f.dM()) <= NAMED_DEDUPE_M) {
        if (f.offsetM() < kept.offsetM()) {
          out.set(i, f);
        }
        return;
      }
    }
    out.add(f);
  }

  /**
   * The answer with its indices carried from the sent points to the caller's ({@code sent[k]} is
   * the caller's index of the k-th sent point, {@link RouteSlicer.Plan#sent()}). An inserted
   * point then names the last <em>sent</em> point before it: a point the thinning dropped has no
   * point of its own in the answer.
   */
  public static RouteDetailsResponse reindex(RouteDetailsResponse response, int[] sent) {
    if (isIdentity(sent)) {
      return response;
    }
    List<OutputPoint> points = null;
    if (response.points() != null) {
      points = new ArrayList<>(response.points().size());
      for (OutputPoint p : response.points()) {
        points.add(
            new OutputPoint(
                p.dM(),
                map(sent, p.index()),
                p.origin(),
                p.reasons(),
                p.lat(),
                p.lon(),
                p.ele(),
                p.eleSmoothed(),
                p.eleMethod(),
                p.gainCumM(),
                p.lossCumM()));
      }
    }
    List<Segment> segments = null;
    if (response.segments() != null) {
      segments = new ArrayList<>(response.segments().size());
      for (Segment s : response.segments()) {
        segments.add(
            new Segment(
                s.fromM(),
                s.toM(),
                map(sent, s.fromIndex()),
                map(sent, s.toIndex()),
                s.structure(),
                s.structureSource(),
                s.surface(),
                s.wayKind(),
                s.matched(),
                s.unmatchedReason(),
                s.roadClass()));
      }
    }
    List<Edge> edges = null;
    if (response.edges() != null) {
      try {
        edges = new ArrayList<>(response.edges().size());
        for (Edge e : response.edges()) {
          edges.add(
              new Edge(
                  e.fromM(),
                  e.toM(),
                  map(sent, e.fromIndex()),
                  map(sent, e.toIndex()),
                  e.fromNode(),
                  e.toNode(),
                  e.partial(),
                  e.lengthM(),
                  e.traversedM(),
                  e.fromOffsetM(),
                  e.toOffsetM(),
                  e.oneway(),
                  e.geometry(),
                  e.fromGainCumM(),
                  e.toGainCumM(),
                  e.fromLossCumM(),
                  e.toLossCumM(),
                  e.structure(),
                  e.surface(),
                  e.wayKind(),
                  e.tracktype(),
                  e.bicycle(),
                  e.foot()));
        }
      } catch (RuntimeException ex) {
        LOG.error("edges could not be reindexed, dropped (profile kept)", ex);
        edges = null;
      }
    }
    return new RouteDetailsResponse(
        response.meta(),
        response.status(),
        points,
        segments,
        response.summary(),
        response.quality(),
        edges,
        response.edgesDropped() || (edges == null && response.edges() != null),
        response.namedFeatures());
  }

  /**
   * The point an index is anchored on: the first whose index is at least {@code localIndex}, which
   * is that input point (an input point comes before the points inserted after it). A sent point
   * the service dropped as a duplicate of its predecessor falls on the next one: its distance and
   * cumuls are those of the duplicate anyway.
   */
  private static OutputPoint anchor(List<OutputPoint> points, int localIndex) {
    for (OutputPoint p : points) {
      if (p.index() >= localIndex) {
        return p;
      }
    }
    return points.getLast();
  }

  private static void appendSegment(List<Segment> out, Segment s) {
    if (!out.isEmpty()) {
      Segment prev = out.getLast();
      if (Math.abs(prev.toM() - s.fromM()) <= JOIN_TOLERANCE_M
          && Objects.equals(prev.structure(), s.structure())
          && Objects.equals(prev.structureSource(), s.structureSource())
          && Objects.equals(prev.surface(), s.surface())
          && Objects.equals(prev.wayKind(), s.wayKind())
          && prev.matched() == s.matched()
          && Objects.equals(prev.unmatchedReason(), s.unmatchedReason())
          && Objects.equals(prev.roadClass(), s.roadClass())) {
        out.set(
            out.size() - 1,
            new Segment(
                prev.fromM(),
                s.toM(),
                prev.fromIndex(),
                s.toIndex(),
                prev.structure(),
                prev.structureSource(),
                prev.surface(),
                prev.wayKind(),
                prev.matched(),
                prev.unmatchedReason(),
                prev.roadClass()));
        return;
      }
    }
    out.add(s);
  }

  /**
   * {@code e} cut to the core {@code [fromM, toM]} of its slice and moved onto the stitched axes,
   * null when it lies in the overlap. A cut edge is partial; its offsets move by the share of the
   * traversed length cut off, its geometry is cut at that share of its own length, and its
   * cumulative gains are interpolated between its ends.
   *
   * @param gainShift added to a slice's cumulative gain to put it on the stitched one (likewise
   *     {@code lossShift})
   */
  private static @Nullable Edge clipEdge(
      Edge e,
      Slice slice,
      double fromM,
      double toM,
      double shift,
      double gainShift,
      double lossShift) {
    double a = Math.max(fromM, e.fromM());
    double b = Math.min(toM, e.toM());
    if (b <= a) {
      return null;
    }
    double span = e.toM() - e.fromM();
    boolean clipped = a > e.fromM() || b < e.toM();
    double t0 = clipped && span > 0 ? (a - e.fromM()) / span : 0;
    double t1 = clipped && span > 0 ? (b - e.fromM()) / span : 1;
    double traversed = e.traversedM();
    Double fromOffset = e.fromOffsetM();
    Double toOffset = e.toOffsetM();
    String geometry = e.geometry();
    double fromGain = e.fromGainCumM();
    double toGain = e.toGainCumM();
    double fromLoss = e.fromLossCumM();
    double toLoss = e.toLossCumM();
    if (clipped) {
      if (fromOffset != null && toOffset != null) {
        fromOffset = fromOffset + t0 * traversed;
        toOffset = toOffset - (1 - t1) * traversed;
        traversed = toOffset - fromOffset;
      } else {
        traversed = traversed * (t1 - t0);
      }
      if (geometry != null) {
        List<double[]> line = EdgePolylines.decode(geometry);
        double length = EdgePolylines.length(line);
        geometry = EdgePolylines.encode(EdgePolylines.slice(line, t0 * length, t1 * length));
      }
      fromGain = e.fromGainCumM() + (e.toGainCumM() - e.fromGainCumM()) * t0;
      toGain = e.fromGainCumM() + (e.toGainCumM() - e.fromGainCumM()) * t1;
      fromLoss = e.fromLossCumM() + (e.toLossCumM() - e.fromLossCumM()) * t0;
      toLoss = e.fromLossCumM() + (e.toLossCumM() - e.fromLossCumM()) * t1;
    }
    return new Edge(
        a + shift,
        b + shift,
        clamp(slice.from() + e.fromIndex(), slice.coreFrom(), slice.coreTo()),
        clamp(slice.from() + e.toIndex(), slice.coreFrom(), slice.coreTo()),
        e.fromNode(),
        e.toNode(),
        e.partial() || clipped,
        e.lengthM(),
        traversed,
        fromOffset,
        toOffset,
        e.oneway(),
        geometry,
        fromGain + gainShift,
        toGain + gainShift,
        fromLoss + lossShift,
        toLoss + lossShift,
        e.structure(),
        e.surface(),
        e.wayKind(),
        e.tracktype(),
        e.bicycle(),
        e.foot());
  }

  /**
   * An edge added to the stitched ones: joined to the previous one when that is the other half of
   * the same edge a slice boundary cut (same two known nodes, same {@code oneway}, offsets that
   * meet), else kept as it is.
   */
  private static void appendEdge(List<Edge> out, Edge e) {
    if (!out.isEmpty()) {
      Edge prev = out.getLast();
      if (sameEdge(prev, e)) {
        out.set(out.size() - 1, joinEdges(prev, e));
        return;
      }
    }
    out.add(e);
  }

  private static boolean sameEdge(Edge prev, Edge next) {
    return Math.abs(prev.toM() - next.fromM()) <= JOIN_TOLERANCE_M
        && prev.fromNode() != null
        && next.fromNode() != null
        && prev.toNode() != null
        && next.toNode() != null
        && prev.fromNode().id().equals(next.fromNode().id())
        && prev.toNode().id().equals(next.toNode().id())
        && Objects.equals(prev.oneway(), next.oneway())
        && prev.toOffsetM() != null
        && next.fromOffsetM() != null
        && Math.abs(prev.toOffsetM() - next.fromOffsetM()) <= OFFSET_TOLERANCE_M;
  }

  private static Edge joinEdges(Edge prev, Edge next) {
    String geometry = null;
    if (prev.geometry() != null && next.geometry() != null) {
      List<double[]> line = EdgePolylines.decode(prev.geometry());
      List<double[]> tail = EdgePolylines.decode(next.geometry());
      int skip = 0;
      if (!line.isEmpty() && !tail.isEmpty()) {
        double[] end = line.getLast();
        double[] start = tail.getFirst();
        if (Math.abs(end[0] - start[0]) < 1e-6 && Math.abs(end[1] - start[1]) < 1e-6) {
          skip = 1;
        }
      }
      line.addAll(tail.subList(skip, tail.size()));
      geometry = EdgePolylines.encode(line);
    }
    Double length = prev.lengthM();
    boolean partial;
    if (length != null && prev.fromOffsetM() != null && next.toOffsetM() != null) {
      partial =
          !(Math.abs(prev.fromOffsetM()) <= COMPLETE_TOLERANCE_M
              && Math.abs(next.toOffsetM() - length) <= COMPLETE_TOLERANCE_M);
    } else {
      partial = prev.partial() || next.partial();
    }
    return new Edge(
        prev.fromM(),
        next.toM(),
        prev.fromIndex(),
        next.toIndex(),
        prev.fromNode(),
        next.toNode(),
        partial,
        length,
        prev.traversedM() + next.traversedM(),
        prev.fromOffsetM(),
        next.toOffsetM(),
        prev.oneway(),
        geometry,
        prev.fromGainCumM(),
        next.toGainCumM(),
        prev.fromLossCumM(),
        next.toLossCumM(),
        agree(prev.structure(), next.structure()),
        agree(prev.surface(), next.surface()),
        agree(prev.wayKind(), next.wayKind()),
        agree(prev.tracktype(), next.tracktype()),
        agree(prev.bicycle(), next.bicycle()),
        agree(prev.foot(), next.foot()));
  }

  /** What both halves say, null when they differ: the edge is no longer homogeneous. */
  private static <T> @Nullable T agree(@Nullable T a, @Nullable T b) {
    return Objects.equals(a, b) ? a : null;
  }

  private static void appendStructure(List<Structure> out, Structure s) {
    if (!out.isEmpty()) {
      Structure prev = out.getLast();
      if (Math.abs(prev.toM() - s.fromM()) <= JOIN_TOLERANCE_M
          && Objects.equals(prev.kind(), s.kind())
          && Objects.equals(prev.structureSource(), s.structureSource())
          && Objects.equals(prev.method(), s.method())) {
        out.set(
            out.size() - 1,
            new Structure(
                prev.kind(),
                prev.fromM(),
                s.toM(),
                s.toM() - prev.fromM(),
                prev.structureSource(),
                prev.method()));
        return;
      }
    }
    out.add(s);
  }

  private static void appendTerrain(List<TerrainRange> out, TerrainRange t) {
    if (!out.isEmpty()) {
      TerrainRange prev = out.getLast();
      if (Math.abs(prev.toM() - t.fromM()) <= JOIN_TOLERANCE_M
          && Objects.equals(prev.origin(), t.origin())
          && prev.measured() == t.measured()
          && prev.fallbackAfterError() == t.fallbackAfterError()) {
        out.set(
            out.size() - 1,
            new TerrainRange(
                prev.fromM(), t.toM(), prev.origin(), prev.measured(), prev.fallbackAfterError()));
        return;
      }
    }
    out.add(t);
  }

  /**
   * A warning added to the stitched ones: one without a range once, a ranged one merged into an
   * earlier one of the same code and message that it touches or overlaps — a warning cut by a
   * boundary comes out whole, and a point warning on a boundary, kept by both slices, once.
   */
  private static void appendWarning(List<Warning> out, Warning w) {
    if (w.fromM() == null || w.toM() == null) {
      if (!out.contains(w)) {
        out.add(w);
      }
      return;
    }
    for (int i = out.size() - 1; i >= 0; i--) {
      Warning prev = out.get(i);
      if (prev.fromM() == null
          || prev.toM() == null
          || !Objects.equals(prev.code(), w.code())
          || !Objects.equals(prev.message(), w.message())) {
        continue;
      }
      if (w.fromM() <= prev.toM() + JOIN_TOLERANCE_M
          && w.toM() >= prev.fromM() - JOIN_TOLERANCE_M) {
        out.set(
            i,
            new Warning(
                prev.code(),
                prev.message(),
                Math.min(prev.fromM(), w.fromM()),
                Math.max(prev.toM(), w.toM())));
        return;
      }
    }
    out.add(w);
  }

  /** From the least to the most telling: an unknown status ranks above them all. */
  private static final List<String> STRUCTURE_STATUSES =
      List.of("none_found", "applied", "partial", "unavailable", "disabled");

  /**
   * The slices' {@code structure_correction} as one, null when none has any. A textual field (a
   * status per structure type) takes the most telling value; {@code counts} and {@code
   * counts_by_source} are counted on {@code structures} when the summary was asked, summed over the
   * slices otherwise; any other field comes from the first slice that has it.
   */
  static @Nullable JsonNode combineStructureCorrection(
      List<JsonNode> slices, @Nullable List<Structure> structures) {
    if (slices.isEmpty()) {
      return null;
    }
    ObjectNode out = JsonNodeFactory.instance.objectNode();
    for (JsonNode slice : slices) {
      if (!slice.isObject()) {
        continue;
      }
      for (Map.Entry<String, JsonNode> field : slice.properties()) {
        String name = field.getKey();
        JsonNode value = field.getValue();
        JsonNode prev = out.get(name);
        if (prev == null) {
          out.set(name, value.deepCopy());
        } else if (prev.isString() && value.isString()) {
          if (statusRank(value.asString()) > statusRank(prev.asString())) {
            out.set(name, value.deepCopy());
          }
        } else if (prev.isObject() && value.isObject()) {
          ObjectNode sum = (ObjectNode) prev;
          for (Map.Entry<String, JsonNode> count : value.properties()) {
            JsonNode before = sum.get(count.getKey());
            if (before == null) {
              sum.set(count.getKey(), count.getValue().deepCopy());
            } else if (before.isNumber() && count.getValue().isNumber()) {
              sum.put(count.getKey(), before.asLong() + count.getValue().asLong());
            }
          }
        }
      }
    }
    if (structures != null) {
      if (out.has("counts")) {
        out.set("counts", countBy(structures, true));
      }
      if (out.has("counts_by_source")) {
        out.set("counts_by_source", countBy(structures, false));
      }
    }
    return out;
  }

  private static int statusRank(String status) {
    int rank = STRUCTURE_STATUSES.indexOf(status);
    return rank < 0 ? STRUCTURE_STATUSES.size() : rank;
  }

  private static ObjectNode countBy(List<Structure> structures, boolean byMethod) {
    ObjectNode counts = JsonNodeFactory.instance.objectNode();
    for (Structure s : structures) {
      String key = byMethod ? s.method() : s.structureSource();
      if (key != null) {
        counts.put(key, counts.path(key).asLong(0) + 1);
      }
    }
    return counts;
  }

  /**
   * A ranged warning cut to the core and moved, null when it lies outside; a warning without a
   * range is about the whole slice, and {@link #appendWarning} keeps it once.
   */
  private static @Nullable Warning clipWarning(Warning w, double fromM, double toM, double shift) {
    if (w.fromM() == null || w.toM() == null) {
      return w;
    }
    double a = Math.max(fromM, w.fromM());
    double b = Math.min(toM, w.toM());
    if (b < a || (b == a && w.toM() > w.fromM())) {
      return null;
    }
    return new Warning(w.code(), w.message(), a + shift, b + shift);
  }

  private static int clamp(int index, int min, int max) {
    return Math.max(min, Math.min(max, index));
  }

  private static int map(int[] sent, int index) {
    return sent[clamp(index, 0, sent.length - 1)];
  }

  private static boolean isIdentity(int[] sent) {
    for (int k = 0; k < sent.length; k++) {
      if (sent[k] != k) {
        return false;
      }
    }
    return true;
  }
}
