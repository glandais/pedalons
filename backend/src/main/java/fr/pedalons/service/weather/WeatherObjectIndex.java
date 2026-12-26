package fr.pedalons.service.weather;

import fr.pedalons.service.change.ChangeType;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Collection;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Which published objects wait on which weather cell (docs/LEDGER_*.md API-243): when the fetch
 * worker stores a cell, it looks here for the rides, trips and previews to announce a WEATHER
 * change for.
 *
 * <p>In memory and <b>proper to each JVM</b>: rebuilt in full at each planning pass of {@link
 * WeatherPlanner} (the reference is swapped atomically) and completed by the single-object plans
 * ({@code planRide}, {@code planTrip}, {@code planPreview}) in between. During a rolling deploy a
 * backend that has not planned yet, or that fetches a cell planned by the other, may miss an
 * object; that is enough for a signal, since a client resynchronises when its stream reconnects.
 * An object that left a cell stays on it until the next full pass: an extra signal, never a wrong
 * one. A pass that lost a batch only completes the index ({@link #completeWith}).
 */
@ApplicationScoped
public class WeatherObjectIndex {

  /** One object a cell serves: a ride, a trip or a preview, by its internal id. */
  public record ObjectRef(ChangeType type, long id) {}

  private final AtomicReference<Map<CellKey, Set<ObjectRef>>> cells =
      new AtomicReference<>(new ConcurrentHashMap<>());

  /** A new index being filled by a full pass, not visible until {@link #replaceWith}. */
  public static Map<CellKey, Set<ObjectRef>> newBuilder() {
    return new ConcurrentHashMap<>();
  }

  /** Records that {@code ref} needs each of {@code keys}, in {@code target}. */
  public static void add(
      Map<CellKey, Set<ObjectRef>> target, ObjectRef ref, Collection<CellKey> keys) {
    for (CellKey key : keys) {
      target.computeIfAbsent(key, k -> ConcurrentHashMap.newKeySet()).add(ref);
    }
  }

  /** Replaces the whole index, atomically. */
  public void replaceWith(Map<CellKey, Set<ObjectRef>> fresh) {
    cells.set(fresh);
  }

  /**
   * Completes the current index with what a pass that lost a batch has read: the objects of that
   * batch keep the cells they had (docs/LEDGER_*.md API-315).
   */
  public void completeWith(Map<CellKey, Set<ObjectRef>> partial) {
    merge(cells.get(), partial);
  }

  /** Adds every object of {@code source} to {@code target}. */
  static void merge(Map<CellKey, Set<ObjectRef>> target, Map<CellKey, Set<ObjectRef>> source) {
    source.forEach((key, refs) ->
        target.computeIfAbsent(key, k -> ConcurrentHashMap.newKeySet()).addAll(refs));
  }

  /** Completes the current index with one object's cells. */
  public void add(ObjectRef ref, Collection<CellKey> keys) {
    add(cells.get(), ref, keys);
  }

  /** The objects waiting on a cell; empty when none. */
  public Set<ObjectRef> objectsAt(CellKey key) {
    Set<ObjectRef> found = cells.get().get(key);
    return found == null ? Set.of() : new HashSet<>(found);
  }
}
