import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { AssetDto, MediaDto } from '@/api/dto'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}))
vi.mock('./MarkdownEditor', () => ({ MarkdownEditor: () => null }))
const upload = vi.hoisted(() => vi.fn())
vi.mock('@/api/endpoints/assets/assets', () => ({ uploadAsset: upload }))

import { MediaEditor, type MediaEditorProps } from './MediaEditor'

const asset = (id: string) => ({ id, fileName: `${id}.png`, imageUrl: `/${id}/{size}` }) as AssetDto
const media = (markdown: string, logo?: AssetDto): MediaDto => ({
  markdown,
  assets: { images: [], attachments: [], logo },
})

const tree = (props: Partial<MediaEditorProps>) => (
  <MantineProvider>
    <MediaEditor value={media('')} onChange={vi.fn()} teamSlug="velo-club" {...props} />
  </MantineProvider>
)
const inputs = (container: HTMLElement) =>
  container.querySelectorAll<HTMLInputElement>('input[type="file"]')
const file = new File(['x'], 'x.png', { type: 'image/png' })

beforeEach(() => {
  upload.mockReset()
})
afterEach(cleanup)

describe('MediaEditor — logo (docs/LEDGER_*.md WEB-414)', () => {
  it('shows the logo unless the form shows it elsewhere, and never without a team', () => {
    const { rerender } = render(tree({}))
    expect(screen.getByText('logo.upload')).toBeInTheDocument()
    rerender(tree({ hideLogo: true }))
    expect(screen.queryByText('logo.upload')).toBeNull()
    expect(screen.getByText('attachments.add')).toBeInTheDocument()
    rerender(tree({ teamSlug: undefined }))
    expect(screen.queryByText('logo.upload')).toBeNull()
  })

  it('keeps the text typed while the logo uploads', async () => {
    let answer: (a: AssetDto) => void = () => {}
    upload.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const onChange = vi.fn()
    const { container, rerender } = render(tree({ value: media('avant'), onChange }))
    fireEvent.change(inputs(container)[0], { target: { files: [file] } })
    rerender(tree({ value: media('tapé pendant'), onChange }))
    answer(asset('l1'))
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(media('tapé pendant', asset('l1'))))
  })

  it('keeps a logo changed elsewhere while an attachment uploads', async () => {
    let answer: (a: AssetDto) => void = () => {}
    upload.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const onChange = vi.fn()
    const { container, rerender } = render(tree({ hideLogo: true, onChange }))
    fireEvent.change(inputs(container)[0], { target: { files: [file] } })
    rerender(tree({ hideLogo: true, value: media('', asset('l2')), onChange }))
    answer(asset('a1'))
    await waitFor(() => expect(onChange).toHaveBeenCalled())
    expect(onChange.mock.calls[0][0].assets).toMatchObject({
      logo: { id: 'l2' },
      attachments: [{ id: 'a1' }],
    })
  })

  it('removes the logo, and says when an upload failed', async () => {
    upload.mockRejectedValue(new Error('413'))
    const onChange = vi.fn()
    const { container } = render(tree({ value: media('texte', asset('l1')), onChange }))
    fireEvent.click(screen.getByText('logo.remove'))
    expect(onChange).toHaveBeenCalledWith(media('texte'))
    fireEvent.change(inputs(container)[0], { target: { files: [file] } })
    expect(await screen.findByText('error.loading')).toBeInTheDocument()
    expect(onChange).toHaveBeenCalledTimes(1)
  })
})
