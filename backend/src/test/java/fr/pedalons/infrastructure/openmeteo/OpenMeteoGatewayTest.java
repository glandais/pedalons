package fr.pedalons.infrastructure.openmeteo;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

/** Reading Open-Meteo's answer: its two shapes, its holes, and what never reaches a log. */
class OpenMeteoGatewayTest {

  private OpenMeteoGateway gateway;

  /**
   * One location in Paris, over a DST change, as Open-Meteo really answers on 19 October 2026: one
   * offset (+02:00) for the whole window, 26 October included although Paris is then at +01:00.
   */
  private static final String ONE =
      """
      {"latitude":48.85,"longitude":2.35,"elevation":42.0,"utc_offset_seconds":7200,
       "timezone":"Europe/Paris",
       "hourly":{"time":[1792908000,1792911600,1792915200],
                 "temperature_2m":[12.3,12.1,null],
                 "apparent_temperature":[11.0,10.8,10.5],
                 "precipitation_probability":[10,null,30],
                 "precipitation":[0.0,0.1,0.0],
                 "weather_code":[3,61,2],
                 "wind_speed_10m":[14.2,15.0,13.0],
                 "wind_direction_10m":[250,260,270],
                 "wind_gusts_10m":[30.1,null,25.0]},
       "daily":{"time":[1792879200,1792965600],
                "sunrise":[1792908720,1792995180],
                "sunset":[1792946640,1793032920]}}
      """;

  @BeforeEach
  void setUp() {
    gateway = new OpenMeteoGateway();
    gateway.objectMapper = new ObjectMapper();
  }

  @Test
  void parse_oneLocation_isAnObject() {
    List<OpenMeteoForecast> forecasts = gateway.parse(ONE, 1);

    OpenMeteoForecast paris = forecasts.getFirst();
    assertEquals("Europe/Paris", paris.timezone());
    assertEquals(42.0, paris.elevation());
    // The third hour has no temperature: dropped rather than invented.
    assertEquals(2, paris.hours().size());
    assertEquals(Instant.ofEpochSecond(1792908000), paris.hours().getFirst().time());
    assertNull(paris.hours().get(1).precipitationProbability());
    assertNull(paris.hours().get(1).windGusts());
    assertEquals(61, paris.hours().get(1).weatherCode());
  }

  @Test
  void parse_dailyDates_shouldReadTheAnswersOffsetAcrossADstChange() {
    OpenMeteoForecast paris = gateway.parse(ONE, 1).getFirst();

    // 1792879200 = 2026-10-25T00:00+02:00, 1792965600 = 2026-10-26T00:00+02:00. Read in
    // Europe/Paris, the second is 2026-10-25T23:00+01:00: two days on the 25th.
    assertEquals(LocalDate.of(2026, 10, 25), paris.days().getFirst().date());
    assertEquals(LocalDate.of(2026, 10, 26), paris.days().get(1).date());
  }

  @Test
  void parse_severalLocations_isAnArrayInOrder() {
    List<OpenMeteoForecast> forecasts = gateway.parse("[" + ONE + "," + ONE + "]", 2);

    assertEquals(2, forecasts.size());
  }

  @Test
  void parse_aShortAnswer_shouldFailRatherThanMisplaceAForecast() {
    OpenMeteoException e =
        assertThrows(OpenMeteoException.class, () -> gateway.parse("[" + ONE + "]", 2));
    assertFalse(e.isRateLimited());
  }

  @Test
  void parse_anErrorBody_shouldFail() {
    assertThrows(
        OpenMeteoException.class,
        () -> gateway.parse("{\"error\":true,\"reason\":\"Latitude must be in range\"}", 1));
  }

  /** Two models: every hourly and daily field is suffixed. Météo-France has no rain probability. */
  private static final String TWO =
      """
      {"latitude":47.2,"longitude":-1.55,"elevation":12.0,"utc_offset_seconds":3600,
       "timezone":"Europe/Paris",
       "hourly":{"time":[1792908000,1792911600],
                 "temperature_2m_meteofrance_seamless":[9.3,9.0],
                 "apparent_temperature_meteofrance_seamless":[8.0,7.8],
                 "precipitation_probability_meteofrance_seamless":[null,null],
                 "precipitation_meteofrance_seamless":[0.0,null],
                 "weather_code_meteofrance_seamless":[3,3],
                 "wind_speed_10m_meteofrance_seamless":[14.2,15.0],
                 "wind_direction_10m_meteofrance_seamless":[264,260],
                 "wind_gusts_10m_meteofrance_seamless":[30.1,31.0],
                 "temperature_2m_ecmwf_ifs":[5.9,4.6],
                 "apparent_temperature_ecmwf_ifs":[4.0,3.0],
                 "precipitation_probability_ecmwf_ifs":[10,20],
                 "precipitation_ecmwf_ifs":[0.0,0.1],
                 "weather_code_ecmwf_ifs":[2,61],
                 "wind_speed_10m_ecmwf_ifs":[12.0,13.0],
                 "wind_direction_10m_ecmwf_ifs":[331,335],
                 "wind_gusts_10m_ecmwf_ifs":[25.0,26.0]},
       "daily":{"time":[1792879200],
                "sunrise_meteofrance_seamless":[1792908737],
                "sunset_meteofrance_seamless":[1792946657],
                "sunrise_ecmwf_ifs":[1792908720],
                "sunset_ecmwf_ifs":[1792946640]}}
      """;

  @Test
  void parse_twoModels_shouldKeepEcmwfAsTheMainSeries() {
    OpenMeteoForecast nantes = gateway.parse(TWO, 1).getFirst();

    assertEquals(2, nantes.hours().size());
    assertEquals(5.9, nantes.hours().getFirst().temperature());
    assertEquals(10, nantes.hours().getFirst().precipitationProbability());
    // The hour with a mandatory value missing is dropped from Météo-France alone.
    assertEquals(1, nantes.meteofranceHours().size());
    assertEquals(9.3, nantes.meteofranceHours().getFirst().temperature());
    assertEquals(Instant.ofEpochSecond(1792908720), nantes.days().getFirst().sunrise());
  }

  @Test
  void parse_oneModel_shouldReadTheBareFields_andNoMeteofrance() {
    OpenMeteoForecast paris = gateway.parse(ONE, 1).getFirst();

    assertEquals(2, paris.hours().size());
    assertTrue(paris.meteofranceHours().isEmpty());
  }

  @Test
  void weight_shouldBeTheVariablesTimesTheModelsOverTen() {
    assertEquals(1, OpenMeteoGateway.weight(false));
    assertEquals(2, OpenMeteoGateway.weight(true));
    assertEquals(2, OpenMeteoGateway.weight(11, 1));
  }

  @Test
  void forecast_mixedModels_shouldBeRefusedBeforeAnyCall() {
    gateway.enabled = true;

    assertThrows(
        IllegalArgumentException.class,
        () ->
            gateway.forecast(
                List.of(
                    new OpenMeteoGateway.Location(45.75, 4.85, null, true),
                    new OpenMeteoGateway.Location(45.8, 4.9, null, false))));
  }

  @Test
  void redact_shouldNeverLetTheKeyThrough() {
    String message =
        OpenMeteoGateway.redact(
            "Connection reset:"
                + " https://customer-api.open-meteo.com/v1/forecast?latitude=1&apikey=SECRET");
    assertFalse(message.contains("SECRET"));
    assertTrue(message.contains("customer-api.open-meteo.com"));
  }
}
