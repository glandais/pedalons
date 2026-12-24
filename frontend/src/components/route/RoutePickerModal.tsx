import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { keepPreviousData } from '@tanstack/react-query'
import { IconMap, IconArrowsMaximize, IconArrowUp } from '@tabler/icons-react'
import { Stack, Group, Button, Text, SimpleGrid, Center, Loader, Modal, Box } from '@mantine/core'
import { useListRoutes } from '@/api/endpoints/routes/routes'
import type { RouteDto } from '@/api/dto'
import { MarkdownDisplay } from '../../components/common/MarkdownDisplay'
import { Pagination } from '../common/Pagination'
import { useScrollToListTopWithinContainer } from '@/hooks/useScrollToListTop'
import { SearchInput } from '../common/SearchInput'
import { useUnits } from '@/hooks/useUnits'
import { RoutePickerBanner } from './RouteThumbnail'

const PAGE_SIZE = 20

interface RoutePickerModalProps {
  isOpen: boolean
  onClose: () => void
  onSelect: (route: RouteDto | null) => void
  teamSlug: string
  selectedRouteSlug?: string | null
  title?: string
  onCreateNew?: () => void
}

/**
 * Picks any route of the team, by its name: a trip's overall route, a ride template's group. A
 * ride's groups and a trip's stages have the panel that knows where they leave from
 * (`RouteChoicePanel`, docs/LEDGER_*.md WEB-250, WEB-362).
 */
export function RoutePickerModal({
  isOpen,
  onClose,
  onSelect,
  teamSlug,
  selectedRouteSlug,
  title,
  onCreateNew,
}: RoutePickerModalProps) {
  const { t } = useTranslation()
  const { distance, elevation } = useUnits()
  const [page, setPage] = useState(0)
  const { listTopRef, scrollToListTop } = useScrollToListTopWithinContainer()
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput)
      setPage(0)
    }, 300)

    return () => clearTimeout(timer)
  }, [searchInput])

  const {
    data: routesResponse,
    isPending,
    error,
  } = useListRoutes(
    teamSlug,
    {
      page,
      size: PAGE_SIZE,
      search: search || undefined,
      // A team administrator's list includes the deleted routes, which a trip cannot use.
      excludeDeleted: true,
    },
    {
      // The trip sheet mounts this modal for the whole edit session, closed. Without `enabled` it
      // queried the team's route list on every form load — a list most visitors never open.
      query: { placeholderData: keepPreviousData, enabled: isOpen },
    }
  )

  const totalPages = Math.ceil((routesResponse?.total ?? 0) / PAGE_SIZE)
  const routes = routesResponse?.routes || []

  const handleClose = () => {
    setSearchInput('')
    setPage(0)
    onClose()
  }

  return (
    <Modal
      closeButtonProps={{ 'aria-label': t('aria.closeDialog') }}
      opened={isOpen}
      onClose={handleClose}
      title={title || t('routes.picker.title')}
      size="xl"
    >
      <Box data-testid="route-picker">
        <Group mb="md" align="flex-end" wrap="wrap">
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            placeholder={t('routes.picker.search')}
            fullWidth
            style={{ flex: 1 }}
          />
          {onCreateNew && <Button onClick={onCreateNew}>{t('routes.create.title')}</Button>}
        </Group>
        {isPending ? (
          <Center py="xl">
            <Stack align="center">
              <Loader />
              <Text c="dimmed">{t('loading')}</Text>
            </Stack>
          </Center>
        ) : error ? (
          <Center py="xl">
            <Text c="red">{t('error.loading')}</Text>
          </Center>
        ) : routes.length === 0 ? (
          <Center py="xl">
            <Stack align="center">
              <IconMap size={48} color="var(--mantine-color-dimmed)" />
              <Text c="dimmed">{t('routes.picker.noResults')}</Text>
            </Stack>
          </Center>
        ) : (
          <Stack>
            <SimpleGrid ref={listTopRef} cols={{ base: 1, md: 2 }} spacing="md">
              {routes.map((route) => (
                <Button
                  key={route.id}
                  variant="default"
                  h="auto"
                  p="md"
                  onClick={() => onSelect(route)}
                  style={{
                    textAlign: 'left',
                    border:
                      route.slug === selectedRouteSlug
                        ? '2px solid var(--mantine-primary-color-filled)'
                        : undefined,
                    backgroundColor:
                      route.slug === selectedRouteSlug
                        ? 'var(--mantine-primary-color-light)'
                        : undefined,
                  }}
                >
                  <Stack gap="xs" w="100%">
                    <RoutePickerBanner route={route} />
                    <Text fw={500} truncate>
                      {route.name}
                    </Text>
                    <MarkdownDisplay
                      markdown={route.media.markdown}
                      preview={true}
                      maxLength={120}
                    />
                    <Group>
                      <Group gap={4}>
                        <IconArrowsMaximize size={14} />
                        <Text size="xs" c="dimmed">
                          {distance(route.distance)}
                        </Text>
                      </Group>
                      <Group gap={4}>
                        <IconArrowUp size={14} />
                        <Text size="xs" c="dimmed">
                          {elevation(route.elevationGain)}
                        </Text>
                      </Group>
                    </Group>
                  </Stack>
                </Button>
              ))}
            </SimpleGrid>

            <Pagination
              currentPage={page}
              totalPages={totalPages}
              onPageChange={(nextPage) => {
                setPage(nextPage)
                scrollToListTop()
              }}
              variant="compact"
            />
          </Stack>
        )}
        <Box mt="md">
          {selectedRouteSlug && (
            <Button variant="subtle" color="danger" onClick={() => onSelect(null)}>
              {t('routes.picker.clearSelection')}
            </Button>
          )}
          <Button variant="default" onClick={handleClose}>
            {t('actions.cancelAction')}
          </Button>
        </Box>
      </Box>
    </Modal>
  )
}
