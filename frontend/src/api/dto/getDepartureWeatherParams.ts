export type GetDepartureWeatherParams = {
  /** The instant (ISO 8601) */
  at: string
  /**
   * Latitude of the point
   * @minimum -90
   * @maximum 90
   */
  lat: number
  /**
   * Longitude of the point
   * @minimum -180
   * @maximum 180
   */
  lon: number
}
