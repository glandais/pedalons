/**
 * What a route is being chosen for: a group of a ride, or a stage of a trip (docs/LEDGER_*.md WEB-362).
 * The panel and its gestures are the same; only the few sentences that name it differ
 * (`rides.sheet.*` and `trips.sheet.route.*`).
 */
export type RouteHost = 'ride' | 'stage'
