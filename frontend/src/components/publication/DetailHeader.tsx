import { useRef, useState, type ReactNode } from 'react'
import {
  Alert,
  Group,
  Paper,
  Stack,
  Text,
  Title,
  Tooltip,
  type MantineSpacing,
} from '@mantine/core'
import { ShareButton } from '@/components/common/ShareButton'

interface DetailHeaderProps {
  /** Above everything: the siblings' picker of a group or a stage. */
  top?: ReactNode
  /** A small dimmed line over the title: the parent's name on a group or a stage. */
  context?: ReactNode
  /** Left of the title. */
  logo?: ReactNode
  /** The page's name: its single `h1`. */
  title: string
  /** After the title: status, « Vous participez », « Terminé ». */
  badges?: ReactNode
  /** Join, leave, or the page's main action. */
  primary?: ReactNode
  /** « GPS ». */
  gps?: ReactNode
  /** « Modifier », alone or as the split button. */
  edit?: ReactNode
  /** « Retoucher ». */
  retouch?: ReactNode
  /** Renders the share button, with this title. */
  shareTitle?: string
  /** The `⋯` menu (report, block). */
  more?: ReactNode
  /** Why the last action failed, under the title. */
  error?: string | null
  /** Under the title row: the departure, the facts, the tags. */
  children?: ReactNode
  /** The space under the header; `0` inside a `Stack` that already spaces its children. */
  mb?: MantineSpacing | 0
}

/**
 * The one header of every detail page (docs/LEDGER_*.md WEB-206, docs/plans/archive/2026-11-25-en-tetes-de-pages.md §1):
 *
 * 1. the title is the page's single `h1`, wrapping on two lines then ending with an ellipsis, with
 *    its full text in a tooltip when (and only when) it is cut; a tap unfolds it, as no tooltip
 *    opens under a finger (docs/LEDGER_*.md WEB-297);
 * 2. the actions sit on the right, in one fixed order that belongs to this component, never to the
 *    page: primary, GPS, edit, retouch, share, `⋯`;
 * 3. a page gives each action by name; an absent one leaves no hole;
 * 4. on a phone the actions wrap under the title instead of squeezing it.
 */
export function DetailHeader({
  top,
  context,
  logo,
  title,
  badges,
  primary,
  gps,
  edit,
  retouch,
  shareTitle,
  more,
  error,
  children,
  mb = 'lg',
}: DetailHeaderProps) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [clamped, setClamped] = useState(false)
  const [unfolded, setUnfolded] = useState(false)
  // Measured when the pointer arrives: jsdom has no layout, so tests never see a tooltip. No focus
  // event — an h1 takes no focus —, and a screen reader reads the whole title, clamped or not.
  const measure = () => {
    const el = titleRef.current
    setClamped(!!el && el.scrollHeight > el.clientHeight)
  }

  const hasActions = !!(primary || gps || edit || retouch || shareTitle || more)

  return (
    <Paper shadow="xs" p="lg" mb={mb} withBorder component="header">
      <Stack gap="md">
        {top}

        <Group justify="space-between" align="flex-start" wrap="wrap">
          <Stack gap={4} style={{ minWidth: 0, flex: '1 1 18rem' }}>
            {context && (
              <Text size="sm" c="dimmed">
                {context}
              </Text>
            )}
            <Group gap="sm" wrap="nowrap" align="flex-start">
              {logo}
              <Group gap="sm" wrap="wrap" style={{ minWidth: 0 }}>
                <Tooltip
                  label={title}
                  multiline
                  w={320}
                  disabled={!clamped}
                  events={{ hover: true, focus: false, touch: false }}
                >
                  <Title
                    order={1}
                    size="h2"
                    ref={titleRef}
                    lineClamp={unfolded ? undefined : 2}
                    style={{ overflowWrap: 'anywhere' }}
                    onMouseEnter={measure}
                    onClick={(event) => {
                      const { pointerType } = event.nativeEvent as PointerEvent
                      if (pointerType === 'touch') setUnfolded((on) => !on)
                    }}
                  >
                    {title}
                  </Title>
                </Tooltip>
                {badges}
              </Group>
            </Group>
          </Stack>

          {hasActions && (
            <Group gap="xs" wrap="wrap" data-testid="detail-header-actions">
              {primary}
              {gps}
              {edit}
              {retouch}
              {/* The two icons wrap together: a lone `⋯` on a second line reads as a leftover */}
              {(shareTitle || more) && (
                <Group gap="xs" wrap="nowrap">
                  {shareTitle && <ShareButton title={shareTitle} />}
                  {more}
                </Group>
              )}
            </Group>
          )}
        </Group>

        {error && (
          <Alert color="red" variant="light">
            {error}
          </Alert>
        )}

        {children}
      </Stack>
    </Paper>
  )
}
