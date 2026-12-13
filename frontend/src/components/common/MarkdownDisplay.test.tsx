import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MarkdownDisplay } from './MarkdownDisplay'

vi.mock('./AssetImage', () => ({ AssetImage: () => null }))

function renderMd(
  markdown: string,
  props: Partial<React.ComponentProps<typeof MarkdownDisplay>> = {}
) {
  return render(
    <MantineProvider>
      <MarkdownDisplay markdown={markdown} {...props} />
    </MantineProvider>
  )
}

describe('MarkdownDisplay headings (WEB-207)', () => {
  it('puts the highest heading at h2 and keeps the distances, never reaching h1', () => {
    renderMd('# Un\n\n## Deux\n\n### Trois\n\n#### Quatre\n\n###### Six')
    expect(screen.getByRole('heading', { level: 2, name: 'Un' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 3, name: 'Deux' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 4, name: 'Trois' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 5, name: 'Quatre' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 6, name: 'Six' })).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
  })

  it('leaves no gap under the page title when the content starts at ##', () => {
    renderMd('## Programme\n\n### Matin')
    expect(screen.getByRole('heading', { level: 2, name: 'Programme' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 3, name: 'Matin' })).toBeTruthy()
  })

  it('keeps the size of the written level', () => {
    renderMd('## Programme\n\n### Matin')
    const programme = screen.getByRole('heading', { name: 'Programme' })
    expect(programme.style.getPropertyValue('--title-fz')).toContain('h2')
    const matin = screen.getByRole('heading', { name: 'Matin' })
    expect(matin.style.getPropertyValue('--title-fz')).toContain('h3')
  })

  it('starts at h3 under a section', () => {
    renderMd('# Un\n\n## Deux', { topHeadingLevel: 3 })
    expect(screen.getByRole('heading', { level: 3, name: 'Un' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 4, name: 'Deux' })).toBeTruthy()
  })

  it('ignores a # inside a code block', () => {
    renderMd('```\n# pas un titre\n```\n\n### Seul titre')
    expect(screen.getByRole('heading', { level: 2, name: 'Seul titre' })).toBeTruthy()
    expect(screen.getAllByRole('heading')).toHaveLength(1)
  })

  it('renders no heading in preview', () => {
    renderMd('# Un', { preview: true })
    expect(screen.queryByRole('heading')).toBeNull()
  })
})

describe('MarkdownDisplay links', () => {
  const markdown = '[Aide](/support) [Ailleurs](https://example.org) [Piège](//example.org)'

  it('opens every link in a new tab by default', () => {
    renderMd(markdown)
    for (const link of screen.getAllByRole('link')) expect(link).toHaveAttribute('target', '_blank')
  })

  it("keeps the site's own paths in the tab with routerLinks", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <MantineProvider>
            <MarkdownDisplay markdown={markdown} routerLinks />
          </MantineProvider>
        </MemoryRouter>
      </QueryClientProvider>
    )
    expect(screen.getByRole('link', { name: 'Aide' })).not.toHaveAttribute('target')
    expect(screen.getByRole('link', { name: 'Ailleurs' })).toHaveAttribute('target', '_blank')
    expect(screen.getByRole('link', { name: 'Piège' })).toHaveAttribute('target', '_blank')
  })
})

describe('MarkdownDisplay tables (WEB-308)', () => {
  it('reads an escaped « | » as text of its cell, in code too', () => {
    renderMd('| a | b |\n| --- | --- |\n| x \\| y | `p\\|q` |')
    const cells = screen.getAllByRole('cell')
    expect(cells.map((cell) => cell.textContent)).toEqual(['x | y', 'p|q'])
  })
})

describe('MarkdownDisplay text that looks like a directive', () => {
  it('keeps a time written with a colon, bold or not', () => {
    const { container } = renderMd(
      'Saturday rides leave at **8:30**.\n\nMeet at 8:30 sharp, back by 12:15.'
    )
    expect(container.textContent).toContain('leave at 8:30.')
    expect(container.textContent).toContain('Meet at 8:30 sharp, back by 12:15.')
  })

  it('keeps a word after a colon', () => {
    const { container } = renderMd('Note:important, see :bike[here] and a:b{c}')
    expect(container.textContent).toContain('Note:important, see :bike[here] and a:b{c}')
  })
})
