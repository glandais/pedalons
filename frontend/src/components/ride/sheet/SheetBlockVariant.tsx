import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Group, Menu, Stack } from '@mantine/core'
import { IconArrowsSplit } from '@tabler/icons-react'
import { RouteRetouchOperation, type RideRequest } from '@/api/dto'
import { useUnits } from '@/hooks/useUnits'
import { useDeriveOffers } from '../routeMenu/useDeriveOffers'
import type { GroupBlock } from './groupBlocks'
import { SheetVariantAnswer } from './SheetVariantAnswer'
import { blockVariantTargets, variantDistancesKm } from './sheetRoutes'
import type { SheetRouteCore } from './useSheetRouteActions'

interface SheetBlockVariantProps {
  block: GroupBlock & { routeSlug: string }
  groups: RideRequest['groups']
  routes: SheetRouteCore
  label: (index: number) => string
  /** The block's « Changer », on the same line as « Faire une variante ». */
  leading: ReactNode
}

/**
 * « Faire une variante » on a block's route (docs/LEDGER_*.md WEB-260): first « Pour quel groupe ? »
 * — the block's groups and the groups without a route, always asked even with one candidate — then
 * the same answer as in place of a group without a route (`SheetVariantAnswer`), in the block, for
 * that group. Shown only when the engine offers a shorter variant and the month's saves are not
 * spent: never a dead button (plan §4.7.4). The group is held by its key, so the answer follows it
 * through the moves of the blocks, and goes away once the group is no longer a candidate.
 */
export function SheetBlockVariant({
  block,
  groups,
  routes,
  label,
  leading,
}: SheetBlockVariantProps) {
  const { t } = useTranslation()
  const { unitSystem } = useUnits()
  const first = block.indices[0]
  const prefix = `sheet-route-${first}`
  const spent = routes.creation.cost.kind === 'spent'
  const { offers } = useDeriveOffers(routes.context.teamSlug, [block.routeSlug], !spent)
  const offer = offers.get(block.routeSlug)
  // The group's key and the route it was asked for: a block whose route changed (the variant was
  // used for its only group) has nothing more to offer from the old one
  const [asked, setAsked] = useState<{ key: string | undefined; routeSlug: string } | undefined>()
  const chosenKey = asked?.routeSlug === block.routeSlug ? asked.key : undefined

  const offered =
    !spent &&
    !!offer?.available &&
    offer.operations.includes(RouteRetouchOperation.RESIZE) &&
    variantDistancesKm(offer, unitSystem).length > 0

  const candidates = offered ? blockVariantTargets(groups, block) : []
  const chosen =
    chosenKey === undefined
      ? undefined
      : candidates.find((index) => routes.keyOf(index) === chosenKey)
  const info = routes.routeInfo(block.routeSlug)

  // One tree whether a variant is offered or not: the offer comes after the block, and `leading`
  // (« Changer ») holds the focus by then — remounted, it would lose it (docs/LEDGER_*.md WEB-335)
  return (
    <Stack gap="xs">
      <Group gap="xs">
        {leading}
        {offered && (
          <Menu position="bottom-start" withinPortal>
            <Menu.Target>
              <Button
                variant="light"
                size="xs"
                leftSection={<IconArrowsSplit size={14} />}
                disabled={routes.busy}
                data-testid={`${prefix}-variant`}
              >
                {t('rides.sheet.block.variant')}
              </Button>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>{t('rides.sheet.block.variantFor')}</Menu.Label>
              {candidates.map((index) => (
                <Menu.Item
                  key={index}
                  data-testid={`${prefix}-variant-target-${index}`}
                  onClick={() => setAsked({ key: routes.keyOf(index), routeSlug: block.routeSlug })}
                >
                  {groups[index]?.routeSlug
                    ? label(index)
                    : t('rides.sheet.block.variantForNoRoute', { name: label(index) })}
                </Menu.Item>
              ))}
            </Menu.Dropdown>
          </Menu>
        )}
      </Group>
      {offer && chosen !== undefined && (
        <SheetVariantAnswer
          key={chosenKey}
          index={chosen}
          source={{
            key: `for-${chosen}`,
            label: label(chosen),
            routeSlug: block.routeSlug,
            distanceM: undefined,
          }}
          offer={offer}
          routes={routes}
          title={t('rides.sheet.block.variantTitle', {
            route: info.name ?? '',
            name: label(chosen),
          })}
          onClose={() => setAsked(undefined)}
          testIdPrefix={prefix}
        />
      )}
    </Stack>
  )
}
