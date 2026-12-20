import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { SlugEditor } from './SlugEditor'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}))

const pointer = vi.hoisted(() => ({ coarse: false }))
vi.mock('@/hooks/useResponsive', () => ({
  useMediaMatch: (query: string) => query === '(pointer: coarse)' && pointer.coarse,
}))

function renderEditor() {
  return render(
    <MantineProvider>
      <SlugEditor currentSlug="sortie-du-dimanche" baseUrl="/s/" onSlugChange={vi.fn()} />
    </MantineProvider>
  )
}

/** The size Mantine gives an `ActionIcon`: a named size or a pixel value, as a CSS variable. */
const sizeOf = (label: string) =>
  screen.getByRole('button', { name: label }).style.getPropertyValue('--ai-size')

describe('SlugEditor', () => {
  afterEach(() => {
    cleanup()
    pointer.coarse = false
  })

  it('keeps its small buttons on a mouse (WEB-368)', () => {
    renderEditor()
    expect(sizeOf('slug.edit')).toBe('var(--ai-size-sm)')

    fireEvent.click(screen.getByRole('button', { name: 'slug.edit' }))
    expect(sizeOf('actions.save')).toBe('var(--ai-size-sm)')
    expect(sizeOf('actions.cancelAction')).toBe('var(--ai-size-sm)')
  })

  it('gives a finger 44 px buttons: edit, then save and cancel (WEB-368)', () => {
    pointer.coarse = true
    renderEditor()
    expect(sizeOf('slug.edit')).toBe('calc(2.75rem * var(--mantine-scale))')

    fireEvent.click(screen.getByRole('button', { name: 'slug.edit' }))
    expect(sizeOf('actions.save')).toBe('calc(2.75rem * var(--mantine-scale))')
    expect(sizeOf('actions.cancelAction')).toBe('calc(2.75rem * var(--mantine-scale))')
  })
})
