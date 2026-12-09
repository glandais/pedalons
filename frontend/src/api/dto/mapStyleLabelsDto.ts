/**
 * Style documents of a basemap with labels in one language
 */
export interface MapStyleLabelsDto {
  /** ISO 639-1 language code of the labels, lowercase, e.g. 'fr' */
  language: string
  /** Style document to load instead of the basemap's 'url' for a client in this language. */
  url: string
  /** Style document to load instead of the basemap's 'darkVariant' for a client in this language. Null when the basemap has no dark counterpart. */
  darkVariant?: string
}
