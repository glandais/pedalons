import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClientProvider } from '@tanstack/react-query'
import type { RideTemplateDto, TeamDetailDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@/components/common/WallDateTimePicker', () => ({ WallDateTimePicker: () => null }))
vi.mock('@/components/common/Rendezvous', () => ({ Rendezvous: () => null }))

const server = vi.hoisted(() => ({ nextNumber: 12 }))
vi.mock('@/lib/axiosInstance', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/axiosInstance')>()),
  axiosMutator: async ({ method, data }: { method: string; data?: { dateTimes: string[] } }) => {
    if (method !== 'POST') return { slug: 'dimanche', nextNumber: server.nextNumber }
    // As the backend: one number per ride created
    server.nextNumber += data!.dateTimes.length
    return { rides: data!.dateTimes.map(() => ({ groupSummaries: [] })) }
  },
}))

import {
  getGetTemplateQueryKey,
  useGetTemplate,
} from '@/api/endpoints/ride-templates/ride-templates'
import { makeQueryClient } from '@/lib/queryClient'
import { RideProgramForm } from './RideProgramForm'

const TEMPLATE = {
  id: 'tpl1',
  slug: 'dimanche',
  name: 'Sortie du dimanche',
  nextNumber: 12,
  team: { slug: 'velo' },
  groups: [],
  tags: [],
} as unknown as RideTemplateDto
const TEAM = { id: 't1', slug: 'velo', timezone: 'Europe/Paris' } as unknown as TeamDetailDto

/** Reads the template as the editor and « Créer une sortie » do: its values once, at the mount. */
function Editor() {
  const { data } = useGetTemplate('velo', 'dimanche')
  return data ? <NumberField initial={data.nextNumber} /> : null
}
function NumberField({ initial }: { initial?: number }) {
  const [value] = useState(initial)
  return <output>{value}</output>
}

describe('RideProgramForm (WEB-386)', () => {
  afterEach(cleanup)

  it('has the template read again after a programme, not opened on its former number', async () => {
    const client = makeQueryClient()
    // Hovering « Modifier » preloaded it
    client.setQueryData(getGetTemplateQueryKey('velo', 'dimanche'), TEMPLATE)
    const ui = (edit: boolean) => (
      <MantineProvider>
        <QueryClientProvider client={client}>
          <RideProgramForm team={TEAM} template={TEMPLATE} rides={[]} pastRides={[]} />
          {edit && <Editor />}
        </QueryClientProvider>
      </MantineProvider>
    )
    const view = render(ui(false))
    fireEvent.click(screen.getByTestId('ride-program-submit'))
    await vi.waitFor(() => expect(client.isMutating()).toBe(0))
    expect(server.nextNumber).toBe(20)

    view.rerender(ui(true))
    expect(await screen.findByRole('status')).toHaveTextContent('20')
  })
})
