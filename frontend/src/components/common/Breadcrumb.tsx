import { PrefetchLink } from '@/components/common/PrefetchLink'
import { useTranslation } from 'react-i18next'
import { Breadcrumbs, Anchor, Text, Group, Menu, Box, ActionIcon } from '@mantine/core'
import { IconChevronLeft, IconDots } from '@tabler/icons-react'

export interface BreadcrumbSubItemType {
  label: string
  path?: string
}

export interface BreadcrumbItemType {
  label: string
  path?: string
  subItems?: BreadcrumbSubItemType[]
}

interface BreadcrumbProps {
  items: BreadcrumbItemType[]
  showBackLink?: boolean
}

export function Breadcrumb({ items, showBackLink = false }: BreadcrumbProps) {
  const { t } = useTranslation()

  if (items.length === 0) {
    return null
  }

  // For back link: show link to previous item
  const previousItem = items.length > 1 ? items[items.length - 2] : null

  // Below `sm` the trail used to collapse to a single back link, which cost the mobile user
  // every sibling tab of the level — the very silo this port is meant to break. Keep the last
  // two levels instead, with their overflow menu.
  const compactItems = items.slice(-2)

  // `compact`, on a phone: one line whatever the titles, or a long one would widen the whole page
  // (docs/LEDGER_*.md WEB-297). The parent keeps its width, half the line at most, and the page's
  // own name takes what is left, ending with an ellipsis: its h1 holds it in full.
  const renderItem = (item: BreadcrumbItemType, isLast: boolean, key: string, compact = false) => (
    // The item itself, not in a `Fragment`: Mantine would wrap it in a box of its own, which
    // these sizes would not reach
    <Group
      key={key}
      gap={4}
      {...(compact && {
        wrap: 'nowrap' as const,
        miw: 0,
        // Style props: `Breadcrumbs` overwrites `style`
        ...(!isLast && { flex: '0 0 auto', maw: '50%' }),
      })}
    >
      {item.path && !isLast ? (
        <Anchor
          component={PrefetchLink}
          to={item.path}
          size="sm"
          truncate={compact ? 'end' : undefined}
        >
          {item.label}
        </Anchor>
      ) : (
        <Text size="sm" c="dimmed" truncate={compact ? 'end' : undefined}>
          {item.label}
        </Text>
      )}

      {item.subItems && item.subItems.length > 0 && (
        <Menu shadow="md" width={200}>
          <Menu.Target>
            <ActionIcon variant="subtle" size="xs" aria-label={t('aria.more')}>
              <IconDots size={14} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            {item.subItems.map((subItem, bIndex) =>
              subItem.path ? (
                <Menu.Item key={bIndex} component={PrefetchLink} to={subItem.path}>
                  {subItem.label}
                </Menu.Item>
              ) : (
                <Menu.Item key={bIndex} disabled>
                  {subItem.label}
                </Menu.Item>
              )
            )}
          </Menu.Dropdown>
        </Menu>
      )}
    </Group>
  )

  return (
    <Box mb="lg">
      <nav aria-label={t('aria.breadcrumb')}>
        {/* Explicit back link — replaces the trail entirely when a page asks for it */}
        {previousItem && previousItem.path && (
          <Anchor
            component={PrefetchLink}
            to={previousItem.path}
            c="dimmed"
            size="sm"
            mb="xs"
            display={showBackLink ? 'inline-flex' : 'none'}
            style={{ alignItems: 'center' }}
          >
            <IconChevronLeft size={16} style={{ marginRight: 4 }} />
            {previousItem.label}
          </Anchor>
        )}

        {/* Full path from `sm`; last two levels below it. */}
        {!showBackLink && (
          <>
            <Breadcrumbs visibleFrom="sm">
              {items.map((item, index) =>
                renderItem(item, index === items.length - 1, `bc-${index}`)
              )}
            </Breadcrumbs>
            <Breadcrumbs hiddenFrom="sm" style={{ flexWrap: 'nowrap' }}>
              {compactItems.map((item, index) =>
                renderItem(item, index === compactItems.length - 1, `bc-compact-${index}`, true)
              )}
            </Breadcrumbs>
          </>
        )}
      </nav>
    </Box>
  )
}
