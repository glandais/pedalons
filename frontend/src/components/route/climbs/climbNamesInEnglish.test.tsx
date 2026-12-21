import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ClimbRef } from '@/lib/climbSections'

vi.mock('react-i18next', async () => {
  const en = (await import('@/locales/en/common.json')).default as Record<string, string>
  const t = (key: string, options?: Record<string, unknown>) =>
    (en[key] ?? key).replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(options?.[name] ?? ''))
  return { useTranslation: () => ({ t, i18n: { language: 'en', resolvedLanguage: 'en' } }) }
})

import { ClimbDetail } from './ClimbDetail'
import { ClimbLinkList } from './ClimbLinkList'
import { ClimbList } from './ClimbList'

afterEach(cleanup)

const ref = {
  number: 1,
  trackIndex: 0,
  offset: 0,
  climb: {
    startDistance: 0,
    endDistance: 2000,
    elevationGain: 80,
    averageGradient: 4,
    maxGradient: 6,
    parts: [],
    name: 'Côte de Domme',
    namePlace: 'Domme',
    nameKind: 'COTE',
  },
} as unknown as ClimbRef

describe('a climb named by its place, in English (WEB-367)', () => {
  it.each([
    ['the list', <ClimbList refs={[ref]} open={null} onOpen={() => {}} />],
    ['the links of a ride', <ClimbLinkList refs={[ref]} to={() => '/x'} childId="g" />],
    ['the detail', <ClimbDetail climb={ref} tracks={[]} onBack={() => {}} />],
  ])('%s', (_, ui) => {
    render(
      <MantineProvider>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter>{ui}</MemoryRouter>
        </QueryClientProvider>
      </MantineProvider>
    )
    expect(screen.getByText('Climb to Domme')).toBeInTheDocument()
    expect(screen.queryByText('Côte de Domme')).toBeNull()
  })
})
