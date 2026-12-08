import { create } from 'zustand'
import type { Locale } from '@/config/paths'
import sizes from './captures/sizes.json'

/** Where a step is shown: on the site, or in the app. */
export const HELP_VIEWS = ['site', 'app'] as const

export type HelpView = (typeof HELP_VIEWS)[number]

export interface HelpPicture {
  view: HelpView
  src: string
  /** The size it is shown at; the file holds twice as many pixels. */
  width: number
  height: number
}

const files = import.meta.glob<string>('./captures/*.webp', {
  query: '?url',
  import: 'default',
  eager: true,
})

/**
 * The pictures of the capture `id` in a language, site first. A capture may exist on one side only
 * (a screen the app does not have). The files come from `scripts/help-captures.mjs`, never by hand.
 */
export function helpPictures(id: string, locale: Locale): HelpPicture[] {
  return HELP_VIEWS.flatMap((view) => {
    const name = `${id}.${view}.${locale}`
    const src = files[`./captures/${name}.webp`]
    const size = (sizes as Record<string, { width: number; height: number }>)[name]
    return src && size ? [{ view, src, ...size }] : []
  })
}

/** The captures a page's Markdown shows: `![what it shows](join-ride-groups)`. */
export function captureIds(markdown: string): string[] {
  return [...markdown.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)].map(([, id]) => id)
}

/**
 * « Site | Application », the reader's choice, kept from one help page to the next. Undefined until
 * they choose: the pictures then follow the device (HelpCapture.module.css).
 */
export const useHelpView = create<{
  view: HelpView | undefined
  setView: (view: HelpView) => void
}>((set) => ({ view: undefined, setView: (view) => set({ view }) }))
