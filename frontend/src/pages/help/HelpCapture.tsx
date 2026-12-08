import { useTranslation } from 'react-i18next'
import { SegmentedControl } from '@mantine/core'
import { getCurrentLocale } from '@/config/locale-context'
import { useMediaMatch } from '@/hooks/useResponsive'
import { HELP_VIEWS, helpPictures, useHelpView, type HelpView } from './helpCaptures'
import classes from './HelpCapture.module.css'

/**
 * A step in pictures, on the side the reader chose. Spans only: Markdown puts a picture in a
 * paragraph.
 */
export function HelpCapture({ id, alt }: { id: string; alt: string }) {
  const view = useHelpView((state) => state.view)
  const pictures = helpPictures(id, getCurrentLocale())

  return (
    // One side only: shown whatever the choice.
    <span
      className={classes.capture}
      data-choice={pictures.length > 1 ? (view ?? 'device') : undefined}
    >
      {pictures.map(({ view: side, src, width, height }) => (
        <img
          key={side}
          className={classes.picture}
          data-view={side}
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading="lazy"
        />
      ))}
    </span>
  )
}

/** « Site | Application », above a page with pictures. */
export function HelpViewControl() {
  const { t } = useTranslation()
  const { view, setView } = useHelpView()
  const touch = useMediaMatch('(pointer: coarse)')

  return (
    <SegmentedControl
      aria-label={t('help.view.label')}
      value={view ?? (touch ? 'app' : 'site')}
      onChange={(value) => setView(value as HelpView)}
      data={HELP_VIEWS.map((value) => ({ value, label: t(`help.view.${value}`) }))}
      style={{ alignSelf: 'flex-start' }}
    />
  )
}
