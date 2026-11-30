import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Menu, Text } from '@mantine/core'
import { IconChevronDown, IconFileUpload, IconMap, IconSparkles } from '@tabler/icons-react'
import { RouteRetouchOperation, type RouteRetouchOfferDto } from '@/api/dto'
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
}: RideRouteMenuProps) {
  const { t } = useTranslation()
  const units = useUnits()
  const [opened, setOpened] = useState(false)
  const { offers, isPending } = useDeriveOffers(
    teamSlug,
    deriveFrom.map((s) => s.routeSlug),
    opened && deriveFrom.length > 0
  )
  const derivable = deriveFrom.filter((s) => {
    const offer = offers.get(s.routeSlug)
    return offer?.available && offer.operations.includes(RouteRetouchOperation.RESIZE)
  })
  const showDerive = deriveFrom.length > 0 && (isPending || derivable.length > 0)

  return (
    <Button.Group>
      <Button variant="light" size="xs" data-testid={testId} loading={importing} onClick={onSelect}>
        {hasRoute ? t('routes.form.changeRoute') : t('rides.create.form.route.select')}
      </Button>
      <Menu
        position="bottom-end"
        width={300}
        withinPortal
        onOpen={() => setOpened(true)}
        onClose={() => setOpened(false)}
      >
        <Menu.Target>
          <Button
            variant="light"
            size="xs"
            px="xs"
            aria-label={t('rides.routeMenu.more')}
            data-testid={`${testId}-more`}
            disabled={importing}
          >
            <IconChevronDown size={16} />
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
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
                derivable.map((source) => (
                  <Fragment key={source.key}>
                    <Menu.Item
                      data-testid={`${testId}-item-derive-${source.key}`}
                      disabled={!!quotaReason}
                      onClick={() => {
                        const offer = offers.get(source.routeSlug)
                        if (offer) onDerive?.(source, offer)
                      }}
                    >
                      <ItemText
                        label={t('rides.routeMenu.derivedItem', { name: source.label })}
                        hint={t('rides.routeMenu.derivedHint', { name: source.label })}
                      />
                    </Menu.Item>
                  </Fragment>
                ))
              )}
            </>
          )}
        </Menu.Dropdown>
      </Menu>
    </Button.Group>
  )
}
