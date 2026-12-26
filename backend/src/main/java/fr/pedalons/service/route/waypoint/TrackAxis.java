package fr.pedalons.service.route.waypoint;

import fr.pedalons.domain.route.GpxTrack;
import io.github.glandais.engine.path.Path;
import java.util.ArrayList;
import java.util.List;

/**
 * The tracks of a route as arrays, on the axis of distances every client and the FIT export read:
 * the cumulative distance of each point, continued from one track to the next (docs/LEDGER_*.md
 * WEB-100, C3c). A waypoint's distance is a position on this axis.
 */
public final class TrackAxis {

  /** One track: its points, and the distance the tracks before it add. */
  record Segmented(double[] lat, double[] lng, double[] dist, double offset) {}

  /**
   * How far apart two processed tracks still run on the same road: the pipeline may keep other
   * vertices of the part they share. The same tolerance as the site ({@code SAME_ROAD_M} in {@code
   * plannerWaypoints.ts}, docs/LEDGER_*.md WEB-401).
   */
  private static final double SAME_ROAD_M = 12;

  private static final double M_PER_DEGREE = Math.PI / 180 * 6_371_008.8;

  /** Squared length (m²) under which a segment is a point. */
  private static final double MIN_SEGMENT_SQ = 1e-6;

  private final List<Segmented> tracks;
  private final double total;

  private TrackAxis(List<Segmented> tracks, double total) {
    this.tracks = tracks;
    this.total = total;
  }

  List<Segmented> tracks() {
    return tracks;
  }

  /** The length of all the tracks. */
  public double total() {
    return total;
  }

  /** The processed paths a computation just produced, in order. */
  public static TrackAxis ofPaths(List<Path> paths) {
    List<Segmented> tracks = new ArrayList<>(paths.size());
    double offset = 0;
    for (Path path : paths) {
      int n = path.getSize();
      if (n == 0) {
        continue;
      }
      double[] lat = new double[n];
      double[] lng = new double[n];
      double[] dist = new double[n];
      for (int i = 0; i < n; i++) {
        lat[i] = path.latitudeDeg(i);
        lng[i] = path.longitudeDeg(i);
        dist[i] = path.distance(i);
      }
      tracks.add(new Segmented(lat, lng, dist, offset));
      offset += dist[n - 1];
    }
    return new TrackAxis(tracks, offset);
  }

  /** The stored tracks, already sorted by id (the order the distances are cumulated in). */
  public static TrackAxis ofTracks(List<GpxTrack> sortedById) {
    return ofPointLists(sortedById.stream().map(GpxTrack::getTrackPoints).toList());
  }

  /** The stored track points of each track, in order. */
  public static TrackAxis ofPointLists(List<List<GpxTrack.TrackPoint>> trackPoints) {
    List<Segmented> tracks = new ArrayList<>(trackPoints.size());
    double offset = 0;
    for (List<GpxTrack.TrackPoint> points : trackPoints) {
      int n = points.size();
      if (n == 0) {
        continue;
      }
      double[] lat = new double[n];
      double[] lng = new double[n];
      double[] dist = new double[n];
      for (int i = 0; i < n; i++) {
        GpxTrack.TrackPoint p = points.get(i);
        lat[i] = p.lat();
        lng[i] = p.lng();
        dist[i] = p.dist();
      }
      tracks.add(new Segmented(lat, lng, dist, offset));
      offset += dist[n - 1];
    }
    return new TrackAxis(tracks, offset);
  }

  /**
   * Whether {@code other} only extends the end of these tracks (docs/LEDGER_*.md API-334): it first
   * runs along all of them, so a distance on this axis is the same place on the other one. The
   * tracks are compared by rank, since the axis does not count the gaps between them, and as lines,
   * not vertex by vertex. False when either axis is empty.
   */
  public boolean isStartOf(TrackAxis other) {
    if (tracks.isEmpty() || tracks.size() > other.tracks.size()) {
      return false;
    }
    int last = tracks.size() - 1;
    for (int i = 0; i <= last; i++) {
      Segmented mine = tracks.get(i);
      Segmented theirs = other.tracks.get(i);
      double left = leftAfter(mine, theirs);
      // Only the last track may go on: past any other one, what follows it would move
      if (left < 0 || (i < last && left > SAME_ROAD_M)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Walks both tracks from their first point for as long as they run on the same road: the next
   * vertex of one is looked for on what is left of the current segment of the other, so neither
   * cursor goes back (a U-turn on one side only ends the walk). O(n + m).
   *
   * @return what is left of {@code b}, in metres, once {@code a} is ridden to its end; -1 when they
   *     part before
   */
  private static double leftAfter(Segmented a, Segmented b) {
    if (gap(a.lat[0], a.lng[0], b.lat[0], b.lng[0]) > SAME_ROAD_M) {
      return -1;
    }
    int i = 0;
    int j = 0;
    // Where the walk stands on each track
    double aLat = a.lat[0];
    double aLng = a.lng[0];
    double bLat = b.lat[0];
    double bLng = b.lng[0];
    double bDist = b.dist[0];
    while (i + 1 < a.lat.length && j + 1 < b.lat.length) {
      double nextALat = a.lat[i + 1];
      double nextALng = a.lng[i + 1];
      double nextBLat = b.lat[j + 1];
      double nextBLng = b.lng[j + 1];
      if (gap(nextALat, nextALng, nextBLat, nextBLng) <= SAME_ROAD_M) {
        i++;
        j++;
        aLat = nextALat;
        aLng = nextALng;
        bLat = nextBLat;
        bLng = nextBLng;
        bDist = b.dist[j];
        continue;
      }
      double t = nearest(nextALat, nextALng, bLat, bLng, nextBLat, nextBLng);
      double lat = bLat + t * (nextBLat - bLat);
      double lng = bLng + t * (nextBLng - bLng);
      if (gap(nextALat, nextALng, lat, lng) <= SAME_ROAD_M) {
        i++;
        aLat = nextALat;
        aLng = nextALng;
        bLat = lat;
        bLng = lng;
        bDist += t * (b.dist[j + 1] - bDist);
        continue;
      }
      t = nearest(nextBLat, nextBLng, aLat, aLng, nextALat, nextALng);
      lat = aLat + t * (nextALat - aLat);
      lng = aLng + t * (nextALng - aLng);
      if (gap(nextBLat, nextBLng, lat, lng) > SAME_ROAD_M) {
        return -1;
      }
      j++;
      aLat = lat;
      aLng = lng;
      bLat = nextBLat;
      bLng = nextBLng;
      bDist = b.dist[j];
    }
    return i + 1 < a.lat.length ? -1 : b.dist[b.dist.length - 1] - bDist;
  }

  /** The fraction of the segment from a to b where it passes closest to p. */
  private static double nearest(
      double pLat, double pLng, double aLat, double aLng, double bLat, double bLng) {
    double cos = Math.cos(Math.toRadians(pLat));
    double ax = (aLng - pLng) * cos * M_PER_DEGREE;
    double ay = (aLat - pLat) * M_PER_DEGREE;
    double dx = (bLng - aLng) * cos * M_PER_DEGREE;
    double dy = (bLat - aLat) * M_PER_DEGREE;
    double lengthSq = dx * dx + dy * dy;
    return lengthSq < MIN_SEGMENT_SQ
        ? 0
        : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lengthSq));
  }

  /** Metres between two close points, in the same equirectangular frame. */
  private static double gap(double pLat, double pLng, double qLat, double qLng) {
    double cos = Math.cos(Math.toRadians(pLat));
    return Math.hypot((qLng - pLng) * cos * M_PER_DEGREE, (qLat - pLat) * M_PER_DEGREE);
  }
}
