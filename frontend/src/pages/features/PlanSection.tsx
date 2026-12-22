import { useTranslation } from 'react-i18next'
import { List, Paper, SimpleGrid, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { IconCheck, IconInfoCircle } from '@tabler/icons-react'
import { HelpLinks } from './HelpLinks'

/**
 * The free plan and its two limits. The 25 and the 20 written in the texts mirror the backend's
 * `pedalons.limits.free.*`: change them together. Not shown on a single-team site, where nobody
 * creates a team (docs/LEDGER_*.md WEB-381).
 */
export function PlanSection() {
  const { t } = useTranslation()
  const cards = [
    {
      key: 'included',
      title: t('features.plan.included.title'),
      points: [
        t('features.plan.included.point1'),
        t('features.plan.included.point2'),
        t('features.plan.included.point3'),
      ],
      icon: IconCheck,
      variant: 'light',
      more: null,
    },
    {
      key: 'limits',
      title: t('features.plan.limits.title'),
      points: [t('features.plan.limits.point1'), t('features.plan.limits.point2')],
      icon: IconInfoCircle,
      variant: 'default',
      more: t('features.plan.limits.more'),
    },
  ]

  return (
    <section id="plan" aria-labelledby="features-plan-title" className="features-section">
      <Stack gap="lg">
        <Stack gap="xs" align="center" ta="center">
          <Text
            size="sm"
            fw={700}
            tt="uppercase"
            style={{ letterSpacing: 0.4, color: 'var(--mantine-primary-color-light-color)' }}
          >
            {t('features.plan.eyebrow')}
          </Text>
          <Title order={2} id="features-plan-title">
            {t('features.plan.title')}
          </Title>
          <Text size="lg" c="dimmed" maw={600}>
            {t('features.plan.lead')}
          </Text>
        </Stack>
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
          {cards.map(({ key, title, points, icon: Icon, variant, more }) => (
            <Paper key={key} withBorder radius="lg" p="lg">
              <Stack gap="sm">
                <Title order={3} size="h4">
                  {title}
                </Title>
                <List
                  spacing="xs"
                  icon={
                    <ThemeIcon variant={variant} size={22} radius="xl">
                      <Icon size={14} />
                    </ThemeIcon>
                  }
                >
                  {points.map((point) => (
                    <List.Item key={point}>{point}</List.Item>
                  ))}
                </List>
                {more && (
                  <Text size="sm" c="dimmed">
                    {more}
                  </Text>
                )}
              </Stack>
            </Paper>
          ))}
        </SimpleGrid>
        <HelpLinks pages={['plans']} justify="center" />
      </Stack>
    </section>
  )
}
