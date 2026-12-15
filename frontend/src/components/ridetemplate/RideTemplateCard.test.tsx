import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import type { RideTemplateDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'fr' } }),
}))
vi.mock('@/components/common/PrefetchLink', async () => {
  const { Link } = await import('react-router-dom')
  return { PrefetchLink: Link }
})

import { paths } from '@/config/paths'
import { RideTemplateCard } from './RideTemplateCard'

const TEMPLATE = {
  id: 'tpl1',
  slug: 'dimanche',
  name: 'Sortie du dimanche',
  status: 'PUBLISHED',
  nextNumber: 12,
  groupCount: 1,
  markdown: '',
  team: { slug: 'velo' },
  groups: [{ id: 'g1', name: 'A', sortOrder: 0 }],
  tags: [],
} as unknown as RideTemplateDto

function setup(canManage: boolean) {
  render(
    <MantineProvider>
      <MemoryRouter>
        <RideTemplateCard template={TEMPLATE} canManage={canManage} onDelete={() => {}} />
      </MemoryRouter>
    </MantineProvider>
  )
}

describe('RideTemplateCard', () => {
  afterEach(cleanup)

  it('leads an organizer to the programme of the template (WEB-254)', () => {
    setup(true)
    expect(screen.getByRole('link', { name: /rideTemplates.card.programme/ })).toHaveAttribute(
      'href',
      `${paths.rideProgram('velo')}?template=dimanche`
    )
  })

  it('offers no programme to whoever does not manage the templates', () => {
    setup(false)
    expect(screen.queryByRole('link', { name: /rideTemplates.card.programme/ })).toBeNull()
  })
})
