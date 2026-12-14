import * as zod from 'zod'

/**
 * Get all places for a team
 * @summary List places
 */
export const ListPlacesParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const listPlacesQueryFilterEndDefault = false
export const listPlacesQueryFilterStartDefault = false
export const listPlacesQueryPageDefault = 0
export const listPlacesQuerySizeDefault = 50

export const ListPlacesQueryParams = zod.object({
  filterEnd: zod
    .boolean()
    .default(listPlacesQueryFilterEndDefault)
    .describe('Filter to end places only'),
  filterStart: zod
    .boolean()
    .default(listPlacesQueryFilterStartDefault)
    .describe('Filter to start places only'),
  page: zod.int().default(listPlacesQueryPageDefault).describe('Page number'),
  search: zod.string().optional().describe('Search by name or address'),
  size: zod.int().default(listPlacesQuerySizeDefault).describe('Page size'),
})

export const ListPlacesResponse = zod
  .object({
    places: zod
      .array(
        zod.object({
          id: zod.string().describe('Place ID (TSID)'),
          name: zod.string(),
          address: zod.string().optional(),
          link: zod.string().optional(),
          startPlace: zod.boolean(),
          endPlace: zod.boolean(),
          geometry: zod
            .object({
              type: zod.enum(['Point']),
              coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
            })
            .optional()
            .describe('Location coordinates [longitude, latitude]'),
          notes: zod.string().optional().describe('Internal notes, organizers and admins only'),
        })
      )
      .describe('List of places'),
    total: zod.int().describe('Total number of places'),
    page: zod.int().describe('Current page number'),
    size: zod.int().describe('Page size'),
  })
  .describe('Paginated place list response')

/**
 * Create a new place for the team
 * @summary Create place
 */
export const CreatePlaceParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const createPlaceBodyNameMin = 1
export const createPlaceBodyNameMax = 200

export const createPlaceBodyNameRegExp = new RegExp('\\S')
export const createPlaceBodyAddressMin = 3
export const createPlaceBodyAddressMax = 200

export const createPlaceBodyLinkMin = 3
export const createPlaceBodyLinkMax = 200

export const createPlaceBodyNotesMax = 2000

export const CreatePlaceBody = zod
  .object({
    name: zod
      .string()
      .min(createPlaceBodyNameMin)
      .max(createPlaceBodyNameMax)
      .regex(createPlaceBodyNameRegExp)
      .describe('Place name'),
    address: zod
      .string()
      .min(createPlaceBodyAddressMin)
      .max(createPlaceBodyAddressMax)
      .optional()
      .describe('Address'),
    link: zod
      .string()
      .min(createPlaceBodyLinkMin)
      .max(createPlaceBodyLinkMax)
      .optional()
      .describe('External link (e.g., Google Maps URL)'),
    startPlace: zod.boolean().describe('Can be used as ride start point'),
    endPlace: zod.boolean().describe('Can be used as ride end point'),
    geometry: zod
      .object({
        type: zod.enum(['Point']),
        coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('Geographic coordinates [longitude, latitude]'),
    notes: zod
      .string()
      .max(createPlaceBodyNotesMax)
      .optional()
      .describe(
        'Internal notes (gate code, contact, parking...), organizers and admins only. Absent leaves the stored notes unchanged; blank (empty string) clears them.'
      ),
  })
  .describe('Place create/update request')

export const CreatePlaceResponse = zod.object({
  id: zod.string().describe('Place ID (TSID)'),
  name: zod.string(),
  address: zod.string().optional(),
  link: zod.string().optional(),
  startPlace: zod.boolean(),
  endPlace: zod.boolean(),
  geometry: zod
    .object({
      type: zod.enum(['Point']),
      coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
    })
    .optional()
    .describe('Location coordinates [longitude, latitude]'),
  notes: zod.string().optional().describe('Internal notes, organizers and admins only'),
})

/**
 * Update an existing place
 * @summary Update place
 */
export const UpdatePlaceParams = zod.object({
  placeId: zod.string().describe('Place ID (TSID)'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const updatePlaceBodyNameMin = 1
export const updatePlaceBodyNameMax = 200

export const updatePlaceBodyNameRegExp = new RegExp('\\S')
export const updatePlaceBodyAddressMin = 3
export const updatePlaceBodyAddressMax = 200

export const updatePlaceBodyLinkMin = 3
export const updatePlaceBodyLinkMax = 200

export const updatePlaceBodyNotesMax = 2000

export const UpdatePlaceBody = zod
  .object({
    name: zod
      .string()
      .min(updatePlaceBodyNameMin)
      .max(updatePlaceBodyNameMax)
      .regex(updatePlaceBodyNameRegExp)
      .describe('Place name'),
    address: zod
      .string()
      .min(updatePlaceBodyAddressMin)
      .max(updatePlaceBodyAddressMax)
      .optional()
      .describe('Address'),
    link: zod
      .string()
      .min(updatePlaceBodyLinkMin)
      .max(updatePlaceBodyLinkMax)
      .optional()
      .describe('External link (e.g., Google Maps URL)'),
    startPlace: zod.boolean().describe('Can be used as ride start point'),
    endPlace: zod.boolean().describe('Can be used as ride end point'),
    geometry: zod
      .object({
        type: zod.enum(['Point']),
        coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
      })
      .optional()
      .describe('Geographic coordinates [longitude, latitude]'),
    notes: zod
      .string()
      .max(updatePlaceBodyNotesMax)
      .optional()
      .describe(
        'Internal notes (gate code, contact, parking...), organizers and admins only. Absent leaves the stored notes unchanged; blank (empty string) clears them.'
      ),
  })
  .describe('Place create/update request')

export const UpdatePlaceResponse = zod.object({
  id: zod.string().describe('Place ID (TSID)'),
  name: zod.string(),
  address: zod.string().optional(),
  link: zod.string().optional(),
  startPlace: zod.boolean(),
  endPlace: zod.boolean(),
  geometry: zod
    .object({
      type: zod.enum(['Point']),
      coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
    })
    .optional()
    .describe('Location coordinates [longitude, latitude]'),
  notes: zod.string().optional().describe('Internal notes, organizers and admins only'),
})

/**
 * Get a specific place by ID
 * @summary Get place details
 */
export const GetPlaceParams = zod.object({
  placeId: zod.string().describe('Place ID (TSID)'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const GetPlaceResponse = zod.object({
  id: zod.string().describe('Place ID (TSID)'),
  name: zod.string(),
  address: zod.string().optional(),
  link: zod.string().optional(),
  startPlace: zod.boolean(),
  endPlace: zod.boolean(),
  geometry: zod
    .object({
      type: zod.enum(['Point']),
      coordinates: zod.array(zod.number()).describe('Coordinates [longitude, latitude]'),
    })
    .optional()
    .describe('Location coordinates [longitude, latitude]'),
  notes: zod.string().optional().describe('Internal notes, organizers and admins only'),
})

/**
 * Soft delete a place
 * @summary Delete place
 */
export const DeletePlaceParams = zod.object({
  placeId: zod.string().describe('Place ID (TSID)'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const DeletePlaceResponse = zod.void()
