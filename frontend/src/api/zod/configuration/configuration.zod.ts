import * as zod from 'zod'

/**
 * Get frontend configuration including auth and app settings
 * @summary Get application configuration
 */
export const GetConfigResponse = zod
  .object({
    webAuthnRpId: zod
      .string()
      .describe("WebAuthn Relying Party ID: the main site's host, on an alias too"),
    appName: zod.string().describe('Application name'),
    singleTeam: zod.boolean().describe('Single team mode - team creation disabled'),
    enableGpxPlanner: zod
      .boolean()
      .describe(
        'Whether the interactive planner is open in the team-independent GPX tools. When false the tools still accept a .gpx upload, only drawing from scratch is closed. Platform-admin only, per domain.'
      ),
    pinnedTeamSlug: zod
      .string()
      .optional()
      .describe(
        'Slug of the team the site is pinned to (dedicated hostname / alias). Null on a regular multi-team domain. When set, the app roots on this team.'
      ),
    mapStyles: zod
      .array(
        zod
          .object({
            id: zod.string().describe("Stable style identifier, e.g. 'cycling'"),
            label: zod.string().describe('Human-readable label for the style switcher'),
            group: zod
              .string()
              .describe(
                "Section the switcher should list this style under — 'vector', 'satellite' or 'raster'. Clients group consecutive styles sharing a value and localise the heading themselves; an unknown value is rendered as its own section rather than dropped."
              ),
            url: zod
              .string()
              .describe(
                'URL of the MapLibre style document to load in light mode (or at all times when darkVariant is null). Either a third-party style document or, for a raster basemap the server wraps itself, a URL on /api/map/styles/{id}.json.'
              ),
            darkVariant: zod
              .string()
              .optional()
              .describe(
                "URL of the style document to load instead of 'url' when the client renders in dark mode. Null when the style has no dark counterpart — the client then keeps using 'url'."
              ),
            attribution: zod
              .string()
              .optional()
              .describe(
                'Credit the style document does not declare itself, to be displayed IN ADDITION to the attribution the map engine derives from that document — not instead of it. Null for a style that credits itself (most of them) and for a raster basemap, whose credit is already on the source of the wrapper served at /api/map/styles/{id}.json. Non-null only where the provider ships no attribution at all, which would otherwise render the basemap uncredited.'
              ),
            hillshade: zod
              .enum(['FULL', 'SHADOW', 'NONE'])
              .describe(
                "How the client shades the relief over this basemap when the hillshade switch is on, and when it renders the light document (url), or at all times when darkHillshade is null. FULL: shadows and light. SHADOW: the same shadows and exaggeration with a fully transparent light, for a basemap the light would veil (aerial imagery, a raster map). NONE: no hillshade layer at all, for a basemap that already draws its relief; the client then disables its hillshade switch, keeping the user's preference for the next basemap."
              ),
            darkHillshade: zod
              .enum(['FULL', 'SHADOW', 'NONE'])
              .optional()
              .describe(
                "The hillshade mode to apply instead of 'hillshade' when the client renders the dark document (darkVariant). Null: same as 'hillshade'. Meaningless on a style without darkVariant."
              ),
            hillshadeBelow: zod
              .string()
              .optional()
              .describe(
                "Id of a layer of the style document (light and dark alike) under which the client inserts the hillshade layer, so that contours, water, roads and labels stay above the shading. Null, or naming a layer the loaded document lacks: the client inserts it under the first layer whose type is not background, fill, raster or hillshade, or on top when there is none. The client's own overlays (routes, markers) always stay above the hillshade."
              ),
            labels: zod
              .array(
                zod
                  .object({
                    language: zod
                      .string()
                      .describe("ISO 639-1 language code of the labels, lowercase, e.g. 'fr'"),
                    url: zod
                      .string()
                      .describe(
                        "Style document to load instead of the basemap's 'url' for a client in this language."
                      ),
                    darkVariant: zod
                      .string()
                      .optional()
                      .describe(
                        "Style document to load instead of the basemap's 'darkVariant' for a client in this language. Null when the basemap has no dark counterpart."
                      ),
                  })
                  .describe('Style documents of a basemap with labels in one language')
              )
              .optional()
              .describe(
                "The same basemap with its labels in another language, one entry per language: the local name, and under it its translation in that language. A client loads the entry of its interface language instead of 'url' / 'darkVariant' and falls back on them when its language is not listed. Null when the basemap is published in one language only."
              ),
          })
          .describe('A basemap style the clients may offer')
      )
      .describe(
        'Basemaps the clients may offer, in switcher order. Served rather than compiled in, so a tile provider can change without a client release.'
      ),
    tileServerBaseUrl: zod
      .string()
      .describe(
        'Public base URL of the tile host, for a client that builds its own style, sprite or glyph URLs.'
      ),
    defaultCenter: zod
      .object({
        lat: zod.number().describe('Latitude in WGS84 degrees'),
        lon: zod.number().describe('Longitude in WGS84 degrees'),
        zoom: zod.number().describe('Initial zoom level'),
      })
      .describe(
        "Where a map opens before it knows what it is showing. On a site rooted on one team this is that team's location; otherwise the deployment default."
      ),
    terrain: zod
      .object({
        url: zod
          .string()
          .describe(
            'URL of a TileJSON document describing raster-DEM tiles. The document declares the encoding; the clients do not.'
          ),
        maxZoom: zod
          .int()
          .describe(
            'Deepest zoom the provider renders. Honoured by the web, which sets it on the source; the mobile SDKs take their zoom range from the TileJSON instead.'
          ),
      })
      .optional()
      .describe(
        'The elevation source the clients may shade the relief with. Null when the deployment configures none — the clients then offer no relief at all rather than falling back to a provider of their own.'
      ),
    contours: zod
      .object({
        tileUrl: zod
          .string()
          .describe(
            "Absolute template of the vector tiles, with {z}, {x} and {y}. Their only layer is 'contours': one line per height, 'ele' in metres, 'level' 1 for a major line and 0 for a minor one."
          ),
        minZoom: zod.int().describe('Shallowest zoom that has tiles'),
        maxZoom: zod.int().describe('Deepest zoom that has tiles; a client enlarges them above it'),
        attribution: zod
          .string()
          .describe('Credit to show while the lines are on, an HTML fragment with links'),
      })
      .optional()
      .describe(
        "The contour lines the mobile app may draw over a basemap. Null when the deployment serves none — the app then offers no switch. The site ignores it: it computes finer lines from 'terrain'."
      ),
    minSupportedAppVersion: zod
      .string()
      .optional()
      .describe(
        'Oldest mobile build this server still serves, as a semver string. Null when no floor is enforced; a client older than this should tell the user to update.'
      ),
    webPush: zod
      .object({
        apiKey: zod.string().describe('Firebase web API key'),
        projectId: zod.string().describe('Firebase project id, the one the server sends through'),
        appId: zod.string().describe('Firebase web app id'),
        messagingSenderId: zod.string().describe('FCM sender id (the project number)'),
        vapidKey: zod.string().describe("Public VAPID key of the project's web push certificate"),
      })
      .optional()
      .describe(
        'How the site subscribes a browser to push notifications. Null when the push channel is unavailable or the deployment configures no web app — the site then offers no notification on this device.'
      ),
    analytics: zod
      .object({
        countPath: zod
          .string()
          .describe(
            'Same-origin path the site sends a page view to (for example /count), without the query string.'
          ),
      })
      .optional()
      .describe(
        'Where the site counts its page views. Null when the deployment measures no audience — the site then sends nothing. The mobile app ignores it.'
      ),
    gpsAutoSyncEnabled: zod
      .boolean()
      .describe(
        "Whether this deployment sends the routes of a member's rides to their GPS services on its own (GpsServiceConnectionDto.autoSync). When false the clients offer no switch: it would promise a sending that never happens."
      ),
    mainSite: zod
      .object({
        name: zod.string().describe("The main site's name"),
        url: zod.string().describe('Its origin, without a final slash'),
      })
      .optional()
      .describe(
        "On a team's own domain (an alias): the main site, where signing in, signing up, password resets and passkeys happen. Null on the main site."
      ),
    mcpUrl: zod
      .string()
      .optional()
      .describe(
        'Address of the MCP server, to paste in an AI assistant (https://mcp.example.org/mcp). Null when the deployment runs none — the site then hides its help page. The mobile app ignores it.'
      ),
  })
  .describe('Application configuration')

/**
 * Returns the MapLibre style document for a raster basemap whose provider serves tiles only. The URL is the one already carried by MapStyleDto.url — clients hand it to the map engine rather than building it themselves.
 * @summary Get a generated map style
 */
export const GetStyleParams = zod.object({
  id: zod.string(),
})

export const GetStyleResponse = zod
  .looseObject({})
  .describe('A MapLibre GL style specification document')
