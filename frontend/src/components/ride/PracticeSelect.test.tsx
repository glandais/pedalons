import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { Practice } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { PracticeSelect } from './PracticeSelect'

afterEach(cleanup)

function renderSelect(value?: Practice, withHint = false) {
  const onChange = vi.fn()
  render(
    <MantineProvider>
      <PracticeSelect value={value} onChange={onChange} withHint={withHint} data-testid="ps" />
    </MantineProvider>
  )
  return { onChange }
}

describe('PracticeSelect (WEB-232)', () => {
  it('offers the three practices', () => {
    renderSelect()
    fireEvent.click(screen.getByTestId('ps'))
    expect(screen.getByRole('option', { name: 'Route', hidden: true })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Gravel', hidden: true })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'VTT', hidden: true })).toBeTruthy()
  })

  it('reports the chosen practice', () => {
    const { onChange } = renderSelect()
    fireEvent.click(screen.getByTestId('ps'))
    fireEvent.click(screen.getByRole('option', { name: 'Gravel', hidden: true }))
    expect(onChange).toHaveBeenCalledWith('GRAVEL')
  })

  it('reports undefined when cleared', () => {
    const { onChange } = renderSelect('MTB')
    fireEvent.click(screen.getByRole('button', { hidden: true }))
    expect(onChange).toHaveBeenCalledWith(undefined)
  })

  it('shows the hint only on request', () => {
    renderSelect()
    expect(screen.queryByText('Prérègle le sélecteur, le générateur et le tracé.')).toBeNull()
    cleanup()
    renderSelect(undefined, true)
    expect(screen.getByText('Prérègle le sélecteur, le générateur et le tracé.')).toBeTruthy()
  })
})
