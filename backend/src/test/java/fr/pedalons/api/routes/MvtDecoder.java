package fr.pedalons.api.routes;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

/**
 * A minimal Mapbox vector tile reader: layers, then each feature's properties — the geometry is
 * skipped. {@link MvtAssert} searches substrings, which finds a slug but cannot read an integer
 * property such as the heat tile's {@code rides} (a varint), and the project has no MVT library;
 * this covers the protobuf subset of the spec (vector-tile-spec 2.1) a tile from {@code ST_AsMVT}
 * uses (docs/LEDGER_*.md API-216).
 */
public final class MvtDecoder {

  private MvtDecoder() {}

  /** Every layer of {@code tile} by name, each a list of its features' properties. */
  static Map<String, List<Map<String, Object>>> layers(byte[] tile) {
    Map<String, List<Map<String, Object>>> layers = new LinkedHashMap<>();
    Reader reader = new Reader(tile);
    while (reader.hasMore()) {
      long tag = reader.varint();
      if (tag >>> 3 == 3 && (tag & 7) == 2) {
        readLayer(reader.bytes(), layers);
      } else {
        reader.skip((int) (tag & 7));
      }
    }
    return layers;
  }

  /** The {@code slug} of each feature of the {@code routes} layer. */
  public static Set<String> routeSlugs(byte[] tile) {
    Set<String> slugs = new TreeSet<>();
    for (Map<String, Object> feature : layers(tile).getOrDefault("routes", List.of())) {
      slugs.add((String) feature.get("slug"));
    }
    return slugs;
  }

  /** The {@code rides} of each feature of the {@code heat} layer, by its {@code slug}. */
  public static Map<String, Long> ridesBySlug(byte[] tile) {
    Map<String, Long> rides = new HashMap<>();
    for (Map<String, Object> feature : layers(tile).getOrDefault("heat", List.of())) {
      rides.put((String) feature.get("slug"), ((Number) feature.get("rides")).longValue());
    }
    return rides;
  }

  private static void readLayer(byte[] bytes, Map<String, List<Map<String, Object>>> layers) {
    Reader reader = new Reader(bytes);
    String name = null;
    List<byte[]> features = new ArrayList<>();
    List<String> keys = new ArrayList<>();
    List<Object> values = new ArrayList<>();
    while (reader.hasMore()) {
      long tag = reader.varint();
      int field = (int) (tag >>> 3);
      int wireType = (int) (tag & 7);
      if (field == 1 && wireType == 2) {
        name = new String(reader.bytes(), StandardCharsets.UTF_8);
      } else if (field == 2 && wireType == 2) {
        features.add(reader.bytes());
      } else if (field == 3 && wireType == 2) {
        keys.add(new String(reader.bytes(), StandardCharsets.UTF_8));
      } else if (field == 4 && wireType == 2) {
        values.add(readValue(reader.bytes()));
      } else {
        reader.skip(wireType);
      }
    }
    List<Map<String, Object>> properties = new ArrayList<>();
    for (byte[] feature : features) {
      properties.add(readFeatureProperties(feature, keys, values));
    }
    layers.put(name, properties);
  }

  private static Map<String, Object> readFeatureProperties(
      byte[] bytes, List<String> keys, List<Object> values) {
    Map<String, Object> properties = new LinkedHashMap<>();
    Reader reader = new Reader(bytes);
    while (reader.hasMore()) {
      long tag = reader.varint();
      if (tag >>> 3 == 2 && (tag & 7) == 2) {
        Reader tags = new Reader(reader.bytes());
        while (tags.hasMore()) {
          int key = (int) tags.varint();
          int value = (int) tags.varint();
          properties.put(keys.get(key), values.get(value));
        }
      } else {
        reader.skip((int) (tag & 7));
      }
    }
    return properties;
  }

  private static Object readValue(byte[] bytes) {
    Reader reader = new Reader(bytes);
    Object value = null;
    while (reader.hasMore()) {
      long tag = reader.varint();
      int field = (int) (tag >>> 3);
      switch (field) {
        case 1 -> value = new String(reader.bytes(), StandardCharsets.UTF_8);
        case 2 -> value = reader.fixed32();
        case 3 -> value = reader.fixed64();
        case 4, 5 -> value = reader.varint();
        case 6 -> {
          long raw = reader.varint();
          value = (raw >>> 1) ^ -(raw & 1);
        }
        case 7 -> value = reader.varint() != 0;
        default -> reader.skip((int) (tag & 7));
      }
    }
    return value;
  }

  /** Protobuf wire-format cursor. */
  private static final class Reader {
    private final byte[] bytes;
    private int position;

    Reader(byte[] bytes) {
      this.bytes = bytes;
    }

    boolean hasMore() {
      return position < bytes.length;
    }

    long varint() {
      long result = 0;
      int shift = 0;
      while (true) {
        byte b = bytes[position++];
        result |= (long) (b & 0x7f) << shift;
        if ((b & 0x80) == 0) {
          return result;
        }
        shift += 7;
      }
    }

    byte[] bytes() {
      int length = (int) varint();
      ByteArrayOutputStream out = new ByteArrayOutputStream(length);
      out.write(bytes, position, length);
      position += length;
      return out.toByteArray();
    }

    float fixed32() {
      float value = ByteBuffer.wrap(bytes, position, 4).order(ByteOrder.LITTLE_ENDIAN).getFloat();
      position += 4;
      return value;
    }

    double fixed64() {
      double value = ByteBuffer.wrap(bytes, position, 8).order(ByteOrder.LITTLE_ENDIAN).getDouble();
      position += 8;
      return value;
    }

    void skip(int wireType) {
      switch (wireType) {
        case 0 -> varint();
        case 1 -> position += 8;
        case 2 -> {
          // Read the length first: `position += varint()` would add it to the stale position.
          int length = (int) varint();
          position += length;
        }
        case 5 -> position += 4;
        default -> throw new IllegalStateException("Unsupported wire type " + wireType);
      }
    }
  }
}
