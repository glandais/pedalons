import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Anchor,
  Box,
  Button,
  Center,
  Group,
  Loader,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { IconArrowLeft, IconCalendarRepeat, IconFiles, IconPlus } from '@tabler/icons-react'
import type { RideTemplateDto, RouteDetailDto } from '@/api/dto'
import { useGetTeam } from '@/api/endpoints/teams/teams'
import { EmptyState } from '@/components/common/EmptyState'
import { LoadingPage } from '@/components/common/LoadingSpinner'
import { OutOfRangeState } from '@/components/common/OutOfRangeState'
import { Pagination } from '@/components/common/Pagination'
import { PrefetchLink } from '@/components/common/PrefetchLink'
import { QueryStateBoundary } from '@/components/common/QueryStateBoundary'
import { ResultCount } from '@/components/common/ResultCount'
import { focusSoon } from '@/components/ride/sheet/focusSoon'
import { RideProgramForm } from '@/components/ridetemplate/RideProgramForm'
import {
  ProgrammeRoutePanel,
  type ProgrammeRouteTarget,
} from '@/components/ridetemplate/ProgrammeRoutePanel'
import { RideProgramTable } from '@/components/ridetemplate/RideProgramTable'
import { RideTemplateFacts } from '@/components/ridetemplate/RideTemplateFacts'
import { TeamAdminLayout } from '@/components/team/TeamAdminLayout'
import { TeamUnavailable } from '@/components/team/TeamUnavailable'
import { paths } from '@/config/paths'
import { useCanonicalPath } from '@/hooks/useCanonicalPath'
import { focusAndReveal } from '@/lib/reveal'
import { teamAccess } from '@/lib/teamAccess'
import { useAuthStore, selectIsPlatformAdmin } from '@/store/authStore'
import { programmeChooseId, programmeRouteLinkSelector } from './rideProgram'
import { ridesOf, useRideProgramData } from './rideProgramData'
import { readState } from '@/lib/listQuery'

/**
 * « Programme de sorties » (docs/LEDGER_*.md WEB-254, plan docs/plans/2026-12-15-programme-de-sorties.md):
 * pick a template, programme dates from it in one go — one draft per date —, read its upcoming
 * rides as a table « dates × groupes » and choose the routes still to come from their cells. An organizer's page, under the team's administration.
 */
export function RideProgramPage() {
  const { t } = useTranslation()
  const isPlatformAdmin = useAuthStore(selectIsPlatformAdmin)
  const { teamSlug } = useParams<{ teamSlug: string }>()

  const teamQuery = useGetTeam(teamSlug!, { query: { enabled: !!teamSlug } })
  const { data: team, isLoading: isLoadingTeam } = teamQuery
  const canManage = teamAccess(team, isPlatformAdmin).isOrganizer

  const { filters, setFilters, templates, template, rides, lastRides, rows, routes, totalPages } =
    useRideProgramData(teamSlug, !!team && canManage)

  const routesBySlug = useMemo(() => {
    const map = new Map<string, RouteDetailDto>()
    for (const route of routes.data?.routes ?? []) map.set(route.slug, route)
    return map
  }, [routes.data])

  // The cell a route is being chosen for: its panel is open
  const [choosing, setChoosing] = useState<ProgrammeRouteTarget | null>(null)
  // The group just given a route: its button gives way to a link once the table is read again, and
  // the focus follows, unless the person has moved on meanwhile
  const chosenGroup = useRef<string | null>(null)
  useEffect(() => {
    const groupId = chosenGroup.current
    if (!groupId) return
    const link = document.querySelector<HTMLElement>(programmeRouteLinkSelector(groupId))
    if (!link) return
    chosenGroup.current = null
    if (document.activeElement === document.body) focusAndReveal(link)
  }, [rows])
  const closePanel = (groupId: string) => {
    setChoosing(null)
    focusSoon(programmeChooseId(groupId))
  }

  useCanonicalPath(team ? paths.rideProgram(team.slug) : undefined)

  if (isLoadingTeam) {
    return <LoadingPage message={t('loading')} />
  }
  if (!team) {
    return <TeamUnavailable query={teamQuery} />
  }

  const templateList = templates.data?.templates ?? []
  const chooseTemplate = (slug: string | undefined) => setFilters({ template: slug, page: 0 })

  return (
    <TeamAdminLayout team={team} currentTab="ride-program">
      <Stack>
        <Title order={2}>{t('rideProgram.title')}</Title>
        <Text c="dimmed">{t('rideProgram.intro')}</Text>

        <QueryStateBoundary
          {...readState(templates)}
          onRetry={() => void templates.refetch()}
          skeleton={
            <Center py="xl">
              <Loader />
            </Center>
          }
        >
          {templateList.length === 0 ? (
            <EmptyState
              icon={<IconFiles size={48} />}
              title={t('rideProgram.noTemplate.title')}
              description={t('rideProgram.noTemplate.description')}
              actions={
                <Button
                  component={PrefetchLink}
                  to={paths.rideTemplateNew(team.slug)}
                  variant="light"
                  leftSection={<IconPlus size={16} />}
                >
                  {t('list.create.template')}
                </Button>
              }
            />
          ) : !template ? (
            <TemplateChoice templates={templateList} onChoose={chooseTemplate} />
          ) : (
            <Stack>
              <Group justify="space-between" wrap="wrap">
                <Title order={3} size="h4">
                  {t('rideProgram.of', { name: template.name })}
                </Title>
                <Anchor component="button" type="button" onClick={() => chooseTemplate(undefined)}>
                  <Group gap={4} wrap="nowrap">
                    <IconArrowLeft size={16} />
                    {t('rideProgram.changeTemplate')}
                  </Group>
                </Anchor>
              </Group>

              <QueryStateBoundary
                {...readState(rides)}
                onRetry={() => void rides.refetch()}
                isRefreshing={rides.isPlaceholderData}
                skeleton={
                  <Center py="xl">
                    <Loader />
                  </Center>
                }
              >
                <Stack>
                  {/* Keyed on the template: another one starts its own dates afresh. The form reads
                      its first date once: after the past rides answered (WEB-408). */}
                  {lastRides.isLoading ? (
                    <Center py="xl">
                      <Loader />
                    </Center>
                  ) : (
                    <RideProgramForm
                      key={template.id}
                      team={team}
                      template={template}
                      rides={rows}
                      pastRides={ridesOf(lastRides.data)}
                    />
                  )}

                  <Title order={3}>{t('rideProgram.table.title')}</Title>
                  <ResultCount total={rides.data?.total} resource="rides" />
                  {rows.length > 0 ? (
                    <>
                      <RideProgramTable
                        teamSlug={team.slug}
                        template={template}
                        rides={rows}
                        routes={routesBySlug}
                        withRoutes={team.enableRoutes}
                        onChoose={team.enableRides && team.enableRoutes ? setChoosing : undefined}
                      />
                      <Box mt="md">
                        <Pagination
                          currentPage={filters.page}
                          totalPages={totalPages}
                          onPageChange={(page) => setFilters({ page })}
                        />
                      </Box>
                    </>
                  ) : filters.page > 0 ? (
                    <OutOfRangeState onFirstPage={() => setFilters({ page: 0 })} />
                  ) : (
                    <EmptyState
                      icon={<IconCalendarRepeat size={48} />}
                      title={t('rideProgram.empty.title')}
                      description={t('rideProgram.empty.description')}
                    />
                  )}
                </Stack>
              </QueryStateBoundary>
            </Stack>
          )}
        </QueryStateBoundary>
      </Stack>
      {choosing && (
        <ProgrammeRoutePanel
          team={team}
          target={choosing}
          onClose={() => closePanel(choosing.group.id)}
          onChosen={() => {
            chosenGroup.current = choosing.group.id
            closePanel(choosing.group.id)
          }}
        />
      )}
    </TeamAdminLayout>
  )
}

/** The templates to programme from, when the address names none (or one that is gone). */
function TemplateChoice({
  templates,
  onChoose,
}: {
  templates: RideTemplateDto[]
  onChoose: (slug: string) => void
}) {
  const { t } = useTranslation()
  return (
    <Stack gap="sm" data-testid="ride-program-templates">
      <Text fw={500}>{t('rideProgram.chooseTemplate')}</Text>
      {templates.map((template) => (
        <Paper key={template.id} withBorder p="md">
          <Group justify="space-between" wrap="wrap">
            <Stack gap={2}>
              <Text fw={500}>{template.name}</Text>
              <RideTemplateFacts template={template} />
              <Text size="sm" c="dimmed">
                {template.nextNumber != null
                  ? t('rideTemplates.card.nextNumber', { number: template.nextNumber })
                  : t('rideTemplates.card.unnumbered')}
              </Text>
            </Stack>
            <Button
              variant="light"
              leftSection={<IconCalendarRepeat size={16} />}
              onClick={() => onChoose(template.slug)}
            >
              {t('rideProgram.programme')}
            </Button>
          </Group>
        </Paper>
      ))}
    </Stack>
  )
}
