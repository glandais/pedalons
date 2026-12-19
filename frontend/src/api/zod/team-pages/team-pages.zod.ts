import * as zod from 'zod'

/**
 * Get list of additional pages for a team
 * @summary List team pages
 */
export const ListPagesParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const ListPagesResponseItem = zod
  .object({
    id: zod.string().describe('Page ID (TSID)'),
    title: zod.string().describe('Page title'),
    slug: zod.string().describe('Page URL slug'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    order: zod.int().describe('Page order'),
    deleted: zod.boolean().describe('Whether the page is soft-deleted'),
    status: zod
      .enum(['DRAFT', 'PUBLISHED', 'CANCELLED'])
      .describe(
        "Publication status: a DRAFT is listed only to the team's administrators and the platform admin, who are told it is one (docs/LEDGER_*.md WEB-120)"
      ),
    moderationHidden: zod
      .boolean()
      .describe(
        "Hidden by moderation: listed only to the team's organisers, administrators and the platform admin (docs/LEDGER_*.md WEB-120)"
      ),
  })
  .describe('Team page summary for listings')
export const ListPagesResponse = zod.array(ListPagesResponseItem)

/**
 * Create a new team page. Requires admin permissions. Maximum 3 additional pages per team.
 * @summary Create page
 */
export const CreatePageParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const createPageBodyTitleMin = 1
export const createPageBodyTitleMax = 100

export const createPageBodyTitleRegExp = new RegExp('\\S')
export const createPageBodyMediaMarkdownMax = 100000

export const CreatePageBody = zod
  .object({
    title: zod
      .string()
      .min(createPageBodyTitleMin)
      .max(createPageBodyTitleMax)
      .regex(createPageBodyTitleRegExp)
      .describe('Page title'),
    media: zod
      .object({
        markdown: zod.string().max(createPageBodyMediaMarkdownMax).describe('Markdown'),
        assets: zod
          .object({
            logo: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Logo'),
            images: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Images'),
            attachments: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Attachments'),
            originalGpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Original GPX'),
            gpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('GPX'),
            fit: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('FIT'),
            thumbnailLight: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Light thumbnail'),
            thumbnailDark: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Dark thumbnail'),
          })
          .describe('Assets'),
      })
      .describe('Page content'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
  })
  .describe('Team page request')

export const createPageResponseMediaMarkdownMax = 100000

export const CreatePageResponse = zod
  .object({
    team: zod
      .object({
        id: zod.string().describe('Team ID (TSID)'),
        name: zod.string().describe('Team name'),
        slug: zod.string().describe('Team URL slug'),
        visibility: zod
          .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
          .describe('Whether the team is public'),
        logoUrl: zod
          .string()
          .optional()
          .describe(
            "URL template of the team's logo (with a {size} placeholder), when it has one and the caller may download it. Same value as TeamDetailDto.logoUrl, so a publication can show its team's logo without loading the team. Absent when accessible is false and the private team does not publish content by link: its logo is then closed to the caller. Opaque URL: may carry a query string; substitute {size} only."
          ),
        accessible: zod
          .boolean()
          .describe(
            'Whether GET team answers the caller: the team is not private, or the caller is a member of it or a platform admin. A client loads the team, links to it or shows its header only when true; otherwise it renders this summary. The public content of a private team is read by link with this false.'
          ),
        enableRoutes: zod
          .boolean()
          .describe(
            'Whether the team has routes enabled (same value as TeamDetailDto.enableRoutes), carried here so a reader by link of a public ride of a private team, who cannot load the team, knows whether a group without a route is still waiting for one.'
          ),
      })
      .describe('Team'),
    id: zod.string().describe('Page ID (TSID)'),
    title: zod.string().describe('Page title'),
    slug: zod.string().describe('Page URL slug'),
    media: zod
      .object({
        markdown: zod.string().max(createPageResponseMediaMarkdownMax).describe('Markdown'),
        assets: zod
          .object({
            logo: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Logo'),
            images: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Images'),
            attachments: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Attachments'),
            originalGpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Original GPX'),
            gpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('GPX'),
            fit: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('FIT'),
            thumbnailLight: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Light thumbnail'),
            thumbnailDark: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Dark thumbnail'),
          })
          .describe('Assets'),
      })
      .describe('Page content'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    order: zod.int().describe('Page order'),
    deleted: zod.boolean().describe('Whether the page is soft-deleted'),
    permissions: zod
      .object({
        canEdit: zod
          .boolean()
          .describe(
            "Whether the caller may edit this entity (the update endpoints would accept it). For a trip stage, whether they may edit its trip, which a stage is written through. For the team's about page, whether they may edit it through the team update, the only way it is written."
          ),
        canDelete: zod
          .boolean()
          .describe(
            'Whether the caller may delete this entity. For a trip stage, whether they may delete its trip.'
          ),
        canRegister: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may register — a member of the team (or a platform admin), the entity published. On a detail it is exact about timing too: false once every group of the ride has left or the trip is finished, as the join endpoints answer. On list rows it does not look at timing, so it may be true on a row and false on the detail of the same entity. Never counts capacity: a full group still refuses. Absent on the other types.'
          ),
        canComment: zod
          .boolean()
          .optional()
          .describe(
            "Whether the caller may write in the comment thread: a member of the team or a platform admin, whatever the entity's visibility (and, for an application's token, with the participate scope). Reading the thread needs the team membership alone. Absent on the types that carry no comments (team pages, ads)."
          ),
        canSeeParticipants: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may see who takes part (names, the participants endpoints). Same rule as canComment. When false, only the counts are sent. Absent on the other types.'
          ),
        canReport: zod
          .boolean()
          .optional()
          .describe(
            "Rides and trips only: whether the caller may report this content — signed in and not its author, the server refusing a report of one's own content with REPORT_SELF. False for an anonymous caller and for an application's token without the participate scope. Never says who the author is. Absent on the other types."
          ),
        allowedVisibilities: zod
          .array(zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']))
          .optional()
          .describe(
            "The visibilities this entity may be saved with, in the order of the Visibility enum; an editor hides its selector when there is only one. For a route used by a ride or a trip that is not TEAM (drafts included, deleted ones not), TEAM is left out: saving it as TEAM is refused with INCOMPATIBLE_VISIBILITY. That can leave the list empty, when the team accepts nothing but TEAM any more: the route cannot be saved until those usages go TEAM. Present on a detail only: absent on list rows, on embedded summaries, on the types without a visibility of their own (trip stages) and on the team's about page, whose visibility no endpoint sets. Clients that create read TeamDetailDto.allowedContentVisibilities instead."
          ),
        indexable: zod
          .boolean()
          .describe(
            "Whether search engines may index the entity's page: the rule of the sitemap — entity PUBLIC, team PUBLIC, published or cancelled, not hidden by moderation. False means the page must carry noindex. A trip stage carries its trip's answer."
          ),
      })
      .describe(
        'What the caller may do with the page: edit, delete (never the about page), and the visibilities it may be saved with.'
      ),
  })
  .describe('Team page detail')

/**
 * Reorder team pages. Requires admin permissions.
 * @summary Reorder pages
 */
export const ReorderPagesParams = zod.object({
  teamSlug: zod.string().describe('Team URL slug'),
})

export const ReorderPagesBody = zod
  .object({
    pageIds: zod.array(zod.string()).describe('Ordered list of page IDs'),
  })
  .describe('Request to reorder team pages')

export const ReorderPagesResponseItem = zod
  .object({
    id: zod.string().describe('Page ID (TSID)'),
    title: zod.string().describe('Page title'),
    slug: zod.string().describe('Page URL slug'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    order: zod.int().describe('Page order'),
    deleted: zod.boolean().describe('Whether the page is soft-deleted'),
    status: zod
      .enum(['DRAFT', 'PUBLISHED', 'CANCELLED'])
      .describe(
        "Publication status: a DRAFT is listed only to the team's administrators and the platform admin, who are told it is one (docs/LEDGER_*.md WEB-120)"
      ),
    moderationHidden: zod
      .boolean()
      .describe(
        "Hidden by moderation: listed only to the team's organisers, administrators and the platform admin (docs/LEDGER_*.md WEB-120)"
      ),
  })
  .describe('Team page summary for listings')
export const ReorderPagesResponse = zod.array(ReorderPagesResponseItem)

/**
 * Update page information. Requires admin permissions.
 * @summary Update page
 */
export const UpdatePageParams = zod.object({
  pageSlug: zod.string().describe('Page URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const updatePageBodyTitleMin = 1
export const updatePageBodyTitleMax = 100

export const updatePageBodyTitleRegExp = new RegExp('\\S')
export const updatePageBodyMediaMarkdownMax = 100000

export const UpdatePageBody = zod
  .object({
    title: zod
      .string()
      .min(updatePageBodyTitleMin)
      .max(updatePageBodyTitleMax)
      .regex(updatePageBodyTitleRegExp)
      .describe('Page title'),
    media: zod
      .object({
        markdown: zod.string().max(updatePageBodyMediaMarkdownMax).describe('Markdown'),
        assets: zod
          .object({
            logo: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Logo'),
            images: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Images'),
            attachments: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Attachments'),
            originalGpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Original GPX'),
            gpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('GPX'),
            fit: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('FIT'),
            thumbnailLight: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Light thumbnail'),
            thumbnailDark: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Dark thumbnail'),
          })
          .describe('Assets'),
      })
      .describe('Page content'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
  })
  .describe('Team page request')

export const updatePageResponseMediaMarkdownMax = 100000

export const UpdatePageResponse = zod
  .object({
    team: zod
      .object({
        id: zod.string().describe('Team ID (TSID)'),
        name: zod.string().describe('Team name'),
        slug: zod.string().describe('Team URL slug'),
        visibility: zod
          .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
          .describe('Whether the team is public'),
        logoUrl: zod
          .string()
          .optional()
          .describe(
            "URL template of the team's logo (with a {size} placeholder), when it has one and the caller may download it. Same value as TeamDetailDto.logoUrl, so a publication can show its team's logo without loading the team. Absent when accessible is false and the private team does not publish content by link: its logo is then closed to the caller. Opaque URL: may carry a query string; substitute {size} only."
          ),
        accessible: zod
          .boolean()
          .describe(
            'Whether GET team answers the caller: the team is not private, or the caller is a member of it or a platform admin. A client loads the team, links to it or shows its header only when true; otherwise it renders this summary. The public content of a private team is read by link with this false.'
          ),
        enableRoutes: zod
          .boolean()
          .describe(
            'Whether the team has routes enabled (same value as TeamDetailDto.enableRoutes), carried here so a reader by link of a public ride of a private team, who cannot load the team, knows whether a group without a route is still waiting for one.'
          ),
      })
      .describe('Team'),
    id: zod.string().describe('Page ID (TSID)'),
    title: zod.string().describe('Page title'),
    slug: zod.string().describe('Page URL slug'),
    media: zod
      .object({
        markdown: zod.string().max(updatePageResponseMediaMarkdownMax).describe('Markdown'),
        assets: zod
          .object({
            logo: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Logo'),
            images: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Images'),
            attachments: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Attachments'),
            originalGpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Original GPX'),
            gpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('GPX'),
            fit: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('FIT'),
            thumbnailLight: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Light thumbnail'),
            thumbnailDark: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Dark thumbnail'),
          })
          .describe('Assets'),
      })
      .describe('Page content'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    order: zod.int().describe('Page order'),
    deleted: zod.boolean().describe('Whether the page is soft-deleted'),
    permissions: zod
      .object({
        canEdit: zod
          .boolean()
          .describe(
            "Whether the caller may edit this entity (the update endpoints would accept it). For a trip stage, whether they may edit its trip, which a stage is written through. For the team's about page, whether they may edit it through the team update, the only way it is written."
          ),
        canDelete: zod
          .boolean()
          .describe(
            'Whether the caller may delete this entity. For a trip stage, whether they may delete its trip.'
          ),
        canRegister: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may register — a member of the team (or a platform admin), the entity published. On a detail it is exact about timing too: false once every group of the ride has left or the trip is finished, as the join endpoints answer. On list rows it does not look at timing, so it may be true on a row and false on the detail of the same entity. Never counts capacity: a full group still refuses. Absent on the other types.'
          ),
        canComment: zod
          .boolean()
          .optional()
          .describe(
            "Whether the caller may write in the comment thread: a member of the team or a platform admin, whatever the entity's visibility (and, for an application's token, with the participate scope). Reading the thread needs the team membership alone. Absent on the types that carry no comments (team pages, ads)."
          ),
        canSeeParticipants: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may see who takes part (names, the participants endpoints). Same rule as canComment. When false, only the counts are sent. Absent on the other types.'
          ),
        canReport: zod
          .boolean()
          .optional()
          .describe(
            "Rides and trips only: whether the caller may report this content — signed in and not its author, the server refusing a report of one's own content with REPORT_SELF. False for an anonymous caller and for an application's token without the participate scope. Never says who the author is. Absent on the other types."
          ),
        allowedVisibilities: zod
          .array(zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']))
          .optional()
          .describe(
            "The visibilities this entity may be saved with, in the order of the Visibility enum; an editor hides its selector when there is only one. For a route used by a ride or a trip that is not TEAM (drafts included, deleted ones not), TEAM is left out: saving it as TEAM is refused with INCOMPATIBLE_VISIBILITY. That can leave the list empty, when the team accepts nothing but TEAM any more: the route cannot be saved until those usages go TEAM. Present on a detail only: absent on list rows, on embedded summaries, on the types without a visibility of their own (trip stages) and on the team's about page, whose visibility no endpoint sets. Clients that create read TeamDetailDto.allowedContentVisibilities instead."
          ),
        indexable: zod
          .boolean()
          .describe(
            "Whether search engines may index the entity's page: the rule of the sitemap — entity PUBLIC, team PUBLIC, published or cancelled, not hidden by moderation. False means the page must carry noindex. A trip stage carries its trip's answer."
          ),
      })
      .describe(
        'What the caller may do with the page: edit, delete (never the about page), and the visibilities it may be saved with.'
      ),
  })
  .describe('Team page detail')

/**
 * Get detailed page information
 * @summary Get page details
 */
export const GetPageParams = zod.object({
  pageSlug: zod.string().describe('Page URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const getPageResponseMediaMarkdownMax = 100000

export const GetPageResponse = zod
  .object({
    team: zod
      .object({
        id: zod.string().describe('Team ID (TSID)'),
        name: zod.string().describe('Team name'),
        slug: zod.string().describe('Team URL slug'),
        visibility: zod
          .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
          .describe('Whether the team is public'),
        logoUrl: zod
          .string()
          .optional()
          .describe(
            "URL template of the team's logo (with a {size} placeholder), when it has one and the caller may download it. Same value as TeamDetailDto.logoUrl, so a publication can show its team's logo without loading the team. Absent when accessible is false and the private team does not publish content by link: its logo is then closed to the caller. Opaque URL: may carry a query string; substitute {size} only."
          ),
        accessible: zod
          .boolean()
          .describe(
            'Whether GET team answers the caller: the team is not private, or the caller is a member of it or a platform admin. A client loads the team, links to it or shows its header only when true; otherwise it renders this summary. The public content of a private team is read by link with this false.'
          ),
        enableRoutes: zod
          .boolean()
          .describe(
            'Whether the team has routes enabled (same value as TeamDetailDto.enableRoutes), carried here so a reader by link of a public ride of a private team, who cannot load the team, knows whether a group without a route is still waiting for one.'
          ),
      })
      .describe('Team'),
    id: zod.string().describe('Page ID (TSID)'),
    title: zod.string().describe('Page title'),
    slug: zod.string().describe('Page URL slug'),
    media: zod
      .object({
        markdown: zod.string().max(getPageResponseMediaMarkdownMax).describe('Markdown'),
        assets: zod
          .object({
            logo: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Logo'),
            images: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Images'),
            attachments: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Attachments'),
            originalGpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Original GPX'),
            gpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('GPX'),
            fit: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('FIT'),
            thumbnailLight: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Light thumbnail'),
            thumbnailDark: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Dark thumbnail'),
          })
          .describe('Assets'),
      })
      .describe('Page content'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    order: zod.int().describe('Page order'),
    deleted: zod.boolean().describe('Whether the page is soft-deleted'),
    permissions: zod
      .object({
        canEdit: zod
          .boolean()
          .describe(
            "Whether the caller may edit this entity (the update endpoints would accept it). For a trip stage, whether they may edit its trip, which a stage is written through. For the team's about page, whether they may edit it through the team update, the only way it is written."
          ),
        canDelete: zod
          .boolean()
          .describe(
            'Whether the caller may delete this entity. For a trip stage, whether they may delete its trip.'
          ),
        canRegister: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may register — a member of the team (or a platform admin), the entity published. On a detail it is exact about timing too: false once every group of the ride has left or the trip is finished, as the join endpoints answer. On list rows it does not look at timing, so it may be true on a row and false on the detail of the same entity. Never counts capacity: a full group still refuses. Absent on the other types.'
          ),
        canComment: zod
          .boolean()
          .optional()
          .describe(
            "Whether the caller may write in the comment thread: a member of the team or a platform admin, whatever the entity's visibility (and, for an application's token, with the participate scope). Reading the thread needs the team membership alone. Absent on the types that carry no comments (team pages, ads)."
          ),
        canSeeParticipants: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may see who takes part (names, the participants endpoints). Same rule as canComment. When false, only the counts are sent. Absent on the other types.'
          ),
        canReport: zod
          .boolean()
          .optional()
          .describe(
            "Rides and trips only: whether the caller may report this content — signed in and not its author, the server refusing a report of one's own content with REPORT_SELF. False for an anonymous caller and for an application's token without the participate scope. Never says who the author is. Absent on the other types."
          ),
        allowedVisibilities: zod
          .array(zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']))
          .optional()
          .describe(
            "The visibilities this entity may be saved with, in the order of the Visibility enum; an editor hides its selector when there is only one. For a route used by a ride or a trip that is not TEAM (drafts included, deleted ones not), TEAM is left out: saving it as TEAM is refused with INCOMPATIBLE_VISIBILITY. That can leave the list empty, when the team accepts nothing but TEAM any more: the route cannot be saved until those usages go TEAM. Present on a detail only: absent on list rows, on embedded summaries, on the types without a visibility of their own (trip stages) and on the team's about page, whose visibility no endpoint sets. Clients that create read TeamDetailDto.allowedContentVisibilities instead."
          ),
        indexable: zod
          .boolean()
          .describe(
            "Whether search engines may index the entity's page: the rule of the sitemap — entity PUBLIC, team PUBLIC, published or cancelled, not hidden by moderation. False means the page must carry noindex. A trip stage carries its trip's answer."
          ),
      })
      .describe(
        'What the caller may do with the page: edit, delete (never the about page), and the visibilities it may be saved with.'
      ),
  })
  .describe('Team page detail')

/**
 * Delete a team page. Requires admin permissions.
 * @summary Delete page
 */
export const DeletePageParams = zod.object({
  pageSlug: zod.string().describe('Page URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const DeletePageResponse = zod.void()

/**
 * Erase a soft-deleted team page and everything that hangs off it (files). Same rights as restoring it. Irreversible. The plain delete stays a soft delete.
 * @summary Permanently delete team page
 */
export const PurgePageParams = zod.object({
  pageSlug: zod.string().describe('Page URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const PurgePageResponse = zod.void()

/**
 * Change page URL slug. Requires admin permissions.
 * @summary Change page slug
 */
export const ChangePageSlugParams = zod.object({
  pageSlug: zod.string().describe('Current page URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const changePageSlugBodySlugMax = 200

export const changePageSlugBodySlugRegExp = new RegExp('^[a-z0-9]+(-[a-z0-9]+)*$')

export const ChangePageSlugBody = zod
  .object({
    slug: zod
      .string()
      .max(changePageSlugBodySlugMax)
      .regex(changePageSlugBodySlugRegExp)
      .describe('New slug (lowercase letters, numbers, and hyphens only)'),
  })
  .describe('Slug change request')

export const changePageSlugResponseMediaMarkdownMax = 100000

export const ChangePageSlugResponse = zod
  .object({
    team: zod
      .object({
        id: zod.string().describe('Team ID (TSID)'),
        name: zod.string().describe('Team name'),
        slug: zod.string().describe('Team URL slug'),
        visibility: zod
          .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
          .describe('Whether the team is public'),
        logoUrl: zod
          .string()
          .optional()
          .describe(
            "URL template of the team's logo (with a {size} placeholder), when it has one and the caller may download it. Same value as TeamDetailDto.logoUrl, so a publication can show its team's logo without loading the team. Absent when accessible is false and the private team does not publish content by link: its logo is then closed to the caller. Opaque URL: may carry a query string; substitute {size} only."
          ),
        accessible: zod
          .boolean()
          .describe(
            'Whether GET team answers the caller: the team is not private, or the caller is a member of it or a platform admin. A client loads the team, links to it or shows its header only when true; otherwise it renders this summary. The public content of a private team is read by link with this false.'
          ),
        enableRoutes: zod
          .boolean()
          .describe(
            'Whether the team has routes enabled (same value as TeamDetailDto.enableRoutes), carried here so a reader by link of a public ride of a private team, who cannot load the team, knows whether a group without a route is still waiting for one.'
          ),
      })
      .describe('Team'),
    id: zod.string().describe('Page ID (TSID)'),
    title: zod.string().describe('Page title'),
    slug: zod.string().describe('Page URL slug'),
    media: zod
      .object({
        markdown: zod.string().max(changePageSlugResponseMediaMarkdownMax).describe('Markdown'),
        assets: zod
          .object({
            logo: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Logo'),
            images: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Images'),
            attachments: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Attachments'),
            originalGpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Original GPX'),
            gpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('GPX'),
            fit: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('FIT'),
            thumbnailLight: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Light thumbnail'),
            thumbnailDark: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Dark thumbnail'),
          })
          .describe('Assets'),
      })
      .describe('Page content'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    order: zod.int().describe('Page order'),
    deleted: zod.boolean().describe('Whether the page is soft-deleted'),
    permissions: zod
      .object({
        canEdit: zod
          .boolean()
          .describe(
            "Whether the caller may edit this entity (the update endpoints would accept it). For a trip stage, whether they may edit its trip, which a stage is written through. For the team's about page, whether they may edit it through the team update, the only way it is written."
          ),
        canDelete: zod
          .boolean()
          .describe(
            'Whether the caller may delete this entity. For a trip stage, whether they may delete its trip.'
          ),
        canRegister: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may register — a member of the team (or a platform admin), the entity published. On a detail it is exact about timing too: false once every group of the ride has left or the trip is finished, as the join endpoints answer. On list rows it does not look at timing, so it may be true on a row and false on the detail of the same entity. Never counts capacity: a full group still refuses. Absent on the other types.'
          ),
        canComment: zod
          .boolean()
          .optional()
          .describe(
            "Whether the caller may write in the comment thread: a member of the team or a platform admin, whatever the entity's visibility (and, for an application's token, with the participate scope). Reading the thread needs the team membership alone. Absent on the types that carry no comments (team pages, ads)."
          ),
        canSeeParticipants: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may see who takes part (names, the participants endpoints). Same rule as canComment. When false, only the counts are sent. Absent on the other types.'
          ),
        canReport: zod
          .boolean()
          .optional()
          .describe(
            "Rides and trips only: whether the caller may report this content — signed in and not its author, the server refusing a report of one's own content with REPORT_SELF. False for an anonymous caller and for an application's token without the participate scope. Never says who the author is. Absent on the other types."
          ),
        allowedVisibilities: zod
          .array(zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']))
          .optional()
          .describe(
            "The visibilities this entity may be saved with, in the order of the Visibility enum; an editor hides its selector when there is only one. For a route used by a ride or a trip that is not TEAM (drafts included, deleted ones not), TEAM is left out: saving it as TEAM is refused with INCOMPATIBLE_VISIBILITY. That can leave the list empty, when the team accepts nothing but TEAM any more: the route cannot be saved until those usages go TEAM. Present on a detail only: absent on list rows, on embedded summaries, on the types without a visibility of their own (trip stages) and on the team's about page, whose visibility no endpoint sets. Clients that create read TeamDetailDto.allowedContentVisibilities instead."
          ),
        indexable: zod
          .boolean()
          .describe(
            "Whether search engines may index the entity's page: the rule of the sitemap — entity PUBLIC, team PUBLIC, published or cancelled, not hidden by moderation. False means the page must carry noindex. A trip stage carries its trip's answer."
          ),
      })
      .describe(
        'What the caller may do with the page: edit, delete (never the about page), and the visibilities it may be saved with.'
      ),
  })
  .describe('Team page detail')

/**
 * Restore a soft-deleted team page. Requires admin permissions.
 * @summary Restore page
 */
export const UndeletePageParams = zod.object({
  pageSlug: zod.string().describe('Page URL slug'),
  teamSlug: zod.string().describe('Team URL slug'),
})

export const undeletePageResponseMediaMarkdownMax = 100000

export const UndeletePageResponse = zod
  .object({
    team: zod
      .object({
        id: zod.string().describe('Team ID (TSID)'),
        name: zod.string().describe('Team name'),
        slug: zod.string().describe('Team URL slug'),
        visibility: zod
          .enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC'])
          .describe('Whether the team is public'),
        logoUrl: zod
          .string()
          .optional()
          .describe(
            "URL template of the team's logo (with a {size} placeholder), when it has one and the caller may download it. Same value as TeamDetailDto.logoUrl, so a publication can show its team's logo without loading the team. Absent when accessible is false and the private team does not publish content by link: its logo is then closed to the caller. Opaque URL: may carry a query string; substitute {size} only."
          ),
        accessible: zod
          .boolean()
          .describe(
            'Whether GET team answers the caller: the team is not private, or the caller is a member of it or a platform admin. A client loads the team, links to it or shows its header only when true; otherwise it renders this summary. The public content of a private team is read by link with this false.'
          ),
        enableRoutes: zod
          .boolean()
          .describe(
            'Whether the team has routes enabled (same value as TeamDetailDto.enableRoutes), carried here so a reader by link of a public ride of a private team, who cannot load the team, knows whether a group without a route is still waiting for one.'
          ),
      })
      .describe('Team'),
    id: zod.string().describe('Page ID (TSID)'),
    title: zod.string().describe('Page title'),
    slug: zod.string().describe('Page URL slug'),
    media: zod
      .object({
        markdown: zod.string().max(undeletePageResponseMediaMarkdownMax).describe('Markdown'),
        assets: zod
          .object({
            logo: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Logo'),
            images: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Images'),
            attachments: zod
              .array(
                zod.object({
                  id: zod.string().describe('ID (TSID)'),
                  fileName: zod.string().describe('Filename'),
                  contentType: zod.string().describe('Content-Type'),
                  url: zod
                    .string()
                    .describe(
                      'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                    ),
                  imageUrl: zod
                    .string()
                    .optional()
                    .describe(
                      'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                    ),
                  imageDimensions: zod
                    .object({
                      width: zod.int().optional(),
                      height: zod.int().optional(),
                    })
                    .optional()
                    .describe('image dimensions'),
                  size: zod
                    .int()
                    .optional()
                    .describe(
                      'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                    ),
                  trackExtent: zod
                    .object({
                      width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                      height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    })
                    .optional()
                    .describe(
                      'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                    ),
                })
              )
              .describe('Attachments'),
            originalGpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Original GPX'),
            gpx: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('GPX'),
            fit: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('FIT'),
            thumbnailLight: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Light thumbnail'),
            thumbnailDark: zod
              .object({
                id: zod.string().describe('ID (TSID)'),
                fileName: zod.string().describe('Filename'),
                contentType: zod.string().describe('Content-Type'),
                url: zod
                  .string()
                  .describe(
                    'Download URL. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); use it as is.'
                  ),
                imageUrl: zod
                  .string()
                  .optional()
                  .describe(
                    'Image URL template. Opaque: it may carry a query string (a cache-buster that changes when the file is replaced); substitute {size} only.'
                  ),
                imageDimensions: zod
                  .object({
                    width: zod.int().optional(),
                    height: zod.int().optional(),
                  })
                  .optional()
                  .describe('image dimensions'),
                size: zod
                  .int()
                  .optional()
                  .describe(
                    'Size in bytes of the file a download returns (an image as re-encoded on upload); null while not yet known. Ignored in requests.'
                  ),
                trackExtent: zod
                  .object({
                    width: zod.number().describe('Fraction of the side, in ]0, 1]'),
                    height: zod.number().describe('Fraction of the side, in ]0, 1]'),
                  })
                  .optional()
                  .describe(
                    'Where the tracks are in a map thumbnail; null for any other asset, or a thumbnail not redrawn yet. Ignored in requests.'
                  ),
              })
              .optional()
              .describe('Dark thumbnail'),
          })
          .describe('Assets'),
      })
      .describe('Page content'),
    visibility: zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']).describe('Visibility level'),
    order: zod.int().describe('Page order'),
    deleted: zod.boolean().describe('Whether the page is soft-deleted'),
    permissions: zod
      .object({
        canEdit: zod
          .boolean()
          .describe(
            "Whether the caller may edit this entity (the update endpoints would accept it). For a trip stage, whether they may edit its trip, which a stage is written through. For the team's about page, whether they may edit it through the team update, the only way it is written."
          ),
        canDelete: zod
          .boolean()
          .describe(
            'Whether the caller may delete this entity. For a trip stage, whether they may delete its trip.'
          ),
        canRegister: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may register — a member of the team (or a platform admin), the entity published. On a detail it is exact about timing too: false once every group of the ride has left or the trip is finished, as the join endpoints answer. On list rows it does not look at timing, so it may be true on a row and false on the detail of the same entity. Never counts capacity: a full group still refuses. Absent on the other types.'
          ),
        canComment: zod
          .boolean()
          .optional()
          .describe(
            "Whether the caller may write in the comment thread: a member of the team or a platform admin, whatever the entity's visibility (and, for an application's token, with the participate scope). Reading the thread needs the team membership alone. Absent on the types that carry no comments (team pages, ads)."
          ),
        canSeeParticipants: zod
          .boolean()
          .optional()
          .describe(
            'Rides and trips only: whether the caller may see who takes part (names, the participants endpoints). Same rule as canComment. When false, only the counts are sent. Absent on the other types.'
          ),
        canReport: zod
          .boolean()
          .optional()
          .describe(
            "Rides and trips only: whether the caller may report this content — signed in and not its author, the server refusing a report of one's own content with REPORT_SELF. False for an anonymous caller and for an application's token without the participate scope. Never says who the author is. Absent on the other types."
          ),
        allowedVisibilities: zod
          .array(zod.enum(['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']))
          .optional()
          .describe(
            "The visibilities this entity may be saved with, in the order of the Visibility enum; an editor hides its selector when there is only one. For a route used by a ride or a trip that is not TEAM (drafts included, deleted ones not), TEAM is left out: saving it as TEAM is refused with INCOMPATIBLE_VISIBILITY. That can leave the list empty, when the team accepts nothing but TEAM any more: the route cannot be saved until those usages go TEAM. Present on a detail only: absent on list rows, on embedded summaries, on the types without a visibility of their own (trip stages) and on the team's about page, whose visibility no endpoint sets. Clients that create read TeamDetailDto.allowedContentVisibilities instead."
          ),
        indexable: zod
          .boolean()
          .describe(
            "Whether search engines may index the entity's page: the rule of the sitemap — entity PUBLIC, team PUBLIC, published or cancelled, not hidden by moderation. False means the page must carry noindex. A trip stage carries its trip's answer."
          ),
      })
      .describe(
        'What the caller may do with the page: edit, delete (never the about page), and the visibilities it may be saved with.'
      ),
  })
  .describe('Team page detail')
