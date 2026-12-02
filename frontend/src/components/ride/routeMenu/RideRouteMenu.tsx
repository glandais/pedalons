import { Fragment, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionIcon, Button, Menu, Text } from '@mantine/core'
import {
  IconChevronDown,
  IconDots,
  IconFileUpload,
  IconMap,
  IconSparkles,
} from '@tabler/icons-react'
import {
  RouteRetouchOperation,
  RouteRetouchUnavailable,
  type RouteRetouchOfferDto,
} from '@/api/dto'
import { useUnits } from '@/hooks/useUnits'
import { useDeriveOffers } from './useDeriveOffers'

export interface RouteMenuSource {
  /** 'ride' or the group's index as a string: React key and data-testid suffix. */
  key: string
  /** « La sortie » or the group's name. */
  label: string
  routeSlug: string
  /** Metres, for the item's second line. */
  distanceM?: number
}

export interface RideRouteMenuProps {
  testId: string
  teamSlug: string
  hasRoute: boolean
  onSelect: () => void
  onGenerate?: () => void
  generateHint?: string
  /** Opens the file dialog; the route is created from the file without a form (WEB-237). */
  onImport: () => void
  /** A file of this menu is being imported: the button waits. */
  importing?: boolean
  onDraw: () => void
  quotaReason?: string
  sameAs?: RouteMenuSource[]
  onSameAs?: (source: RouteMenuSource) => void
  deriveFrom?: RouteMenuSource[]
  onDerive?: (source: RouteMenuSource, offer: RouteRetouchOfferDto) => void
  /** The main button's label, instead of « Choisir / Changer de parcours » (the ride sheet's blocks). */
  selectLabel?: string
  /** Whom the buttons are for (group names), for screen readers when several menus share a page. */
  subject?: string
  /**
   * Only a « … » button, the whole menu behind it, headed by this label (the ride sheet's « Donner un
   * autre parcours à ce groupe », secondary beside its block's route).
   */
  compactLabel?: string
}

function ItemText({ label, hint }: { label: string; hint?: string }) {
  return (
    <>
      <Text size="sm" fw={500}>
        {label}
      </Text>
      {hint && (
        <Text size="xs" c="dimmed">
          {hint}
        </Text>
      )}
    </>
  )
}

/**
 * « Sélectionner un parcours ▾ »: choosing is the button, every other way to get a route (generate,
 * import, draw, same as another group, derive from one) is in the menu behind the chevron. Pure
 * presentation: it opens no modal, it calls back. Offers to derive from are loaded once opened.
 */
export function RideRouteMenu({
  testId,
  teamSlug,
  hasRoute,
  onSelect,
  onGenerate,
  generateHint,
  onImport,
  importing = false,
  onDraw,
  quotaReason,
  sameAs = [],
  onSameAs,
  deriveFrom = [],
  onDerive,
  selectLabel,
  subject,
  compactLabel,
}: RideRouteMenuProps) {
  const { t } = useTranslation()
  const units = useUnits()
  const [opened, setOpened] = useState(false)
  const { offers, isPending } = useDeriveOffers(
    teamSlug,
    deriveFrom.map((s) => s.routeSlug),
    opened && deriveFrom.length > 0
  )
  // Each source the retouch could start from: offered, greyed with why not yet, or left out
  // (not allowed, no engine, a track it cannot read: nothing to say) — docs/LEDGER_*.md WEB-241
  type Derivable = { source: RouteMenuSource; offer: RouteRetouchOfferDto; blocked?: string }
  const derivable = deriveFrom.flatMap((source): Derivable[] => {
    const offer = offers.get(source.routeSlug)
    if (!offer) return []
    if (offer.available && offer.operations.includes(RouteRetouchOperation.RESIZE)) {
      return [{ source, offer }]
    }
    if (!offer.available && offer.unavailableReason === RouteRetouchUnavailable.NOT_READY) {
      return [{ source, offer, blocked: t('rides.routeMenu.derivedNotReady') }]
    }
    // The engine edits the route, but no distance is within its bounds
    if (offer.available) return [{ source, offer, blocked: t('rides.routeMenu.derivedNoResize') }]
    return []
  })
  const mainLabel =
    selectLabel ?? (hasRoute ? t('routes.form.changeRoute') : t('rides.create.form.route.select'))
  const showDerive = deriveFrom.length > 0 && (isPending || derivable.length > 0)

  const menu = (menuTarget: ReactNode) => (
    <Menu
      position="bottom-end"
      width={300}
      withinPortal
      onOpen={() => setOpened(true)}
      onClose={() => setOpened(false)}
    >
      {menuTarget}
      <Menu.Dropdown>
        {compactLabel && <Menu.Label>{compactLabel}</Menu.Label>}
        <Menu.Item data-testid={`${testId}-item-select`} onClick={onSelect}>
          <ItemText label={t('rides.create.form.route.select')} />
        </Menu.Item>
        <Menu.Label>{t('rides.routeMenu.newSection')}</Menu.Label>
        {onGenerate && (
          <Menu.Item
            data-testid={`${testId}-item-generate`}
            leftSection={<IconSparkles size={16} />}
            disabled={!!quotaReason}
            onClick={onGenerate}
          >
            <ItemText label={t('rides.routeMenu.generate')} hint={quotaReason ?? generateHint} />
          </Menu.Item>
        )}
        <Menu.Item
          data-testid={`${testId}-item-import`}
          leftSection={<IconFileUpload size={16} />}
          onClick={onImport}
        >
          <ItemText label={t('rides.routeMenu.import')} />
        </Menu.Item>
        <Menu.Item
          data-testid={`${testId}-item-draw`}
          leftSection={<IconMap size={16} />}
          disabled={!!quotaReason}
          onClick={onDraw}
        >
          <ItemText
            label={t('rides.routeMenu.draw')}
            hint={quotaReason ? t('rides.routeMenu.quotaSameLimit') : undefined}
          />
        </Menu.Item>
        {sameAs.length > 0 && (
          <>
            <Menu.Divider />
            <Menu.Label>{t('rides.routeMenu.sameAs')}</Menu.Label>
            {sameAs.map((source) => (
              <Menu.Item
                key={source.key}
                data-testid={`${testId}-item-same-${source.key}`}
                onClick={() => onSameAs?.(source)}
              >
                <ItemText
                  label={source.label}
                  hint={source.distanceM != null ? units.distance(source.distanceM) : undefined}
                />
              </Menu.Item>
            ))}
          </>
        )}
        {showDerive && (
          <>
            <Menu.Divider />
            <Menu.Label>{t('rides.routeMenu.derivedFrom')}</Menu.Label>
            {isPending ? (
              <Menu.Item disabled data-testid={`${testId}-item-derive-loading`}>
                <ItemText label={t('rides.routeMenu.derivedLoading')} />
              </Menu.Item>
            ) : (
              derivable.map(({ source, offer, blocked }) => (
                <Fragment key={source.key}>
                  <Menu.Item
                    data-testid={`${testId}-item-derive-${source.key}`}
                    disabled={!!quotaReason || !!blocked}
                    onClick={() => onDerive?.(source, offer)}
                  >
                    <ItemText
                      label={t('rides.routeMenu.derivedItem', { name: source.label })}
                      hint={
                        blocked ??
                        (quotaReason
                          ? t('rides.routeMenu.quotaSameLimit')
                          : t('rides.routeMenu.derivedHint', { name: source.label }))
                      }
                    />
                  </Menu.Item>
                </Fragment>
              ))
            )}
          </>
        )}
      </Menu.Dropdown>
    </Menu>
  )

  if (compactLabel) {
    return menu(
      <Menu.Target>
        <ActionIcon
          variant="subtle"
          aria-label={
            subject
              ? t('rides.routeMenu.forSubject', { action: compactLabel, name: subject })
              : compactLabel
          }
          data-testid={`${testId}-more`}
          loading={importing}
          disabled={importing}
        >
          <IconDots size={16} />
        </ActionIcon>
      </Menu.Target>
    )
  }

  return (
    <Button.Group>
      <Button
        variant="light"
        size="xs"
        data-testid={testId}
        loading={importing}
        aria-label={
          subject
            ? t('rides.routeMenu.forSubject', { action: mainLabel, name: subject })
            : undefined
        }
        onClick={onSelect}
      >
        {mainLabel}
      </Button>
      {menu(
        <Menu.Target>
          <Button
            variant="light"
            size="xs"
            px="xs"
            aria-label={
              subject ? t('rides.routeMenu.moreFor', { name: subject }) : t('rides.routeMenu.more')
            }
            data-testid={`${testId}-more`}
            disabled={importing}
          >
            <IconChevronDown size={16} />
          </Button>
        </Menu.Target>
      )}
    </Button.Group>
  )
}
