import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MarkdownDisplay } from './MarkdownDisplay'

const assetImage = vi.hoisted(() => vi.fn((_props: { assetId: string }) => null))
vi.mock('./AssetImage', () => ({ AssetImage: assetImage }))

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

describe('MarkdownDisplay text that looks like a directive (WEB-318)', () => {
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

  it('keeps « Départ 8:30. » in a single paragraph, with no empty block', () => {
    const { container } = renderMd('Départ 8:30.')
    const paragraphs = container.querySelectorAll('p')
    expect(paragraphs).toHaveLength(1)
    expect(paragraphs[0].textContent).toBe('Départ 8:30.')
    expect(paragraphs[0].parentElement?.children).toHaveLength(1)
  })

  it('keeps a time at the end of a paragraph', () => {
    const { container } = renderMd('Retour à 18:45')
    expect(container.querySelector('p')?.textContent).toBe('Retour à 18:45')
  })

  it('leaves « 8h30 » alone', () => {
    const { container } = renderMd('Départ à 8h30.')
    expect(container.querySelector('p')?.textContent).toBe('Départ à 8h30.')
  })

  it('keeps a range and an English suffix', () => {
    const { container } = renderMd('Open 8:30-12:15, start 8:30am.')
    expect(container.querySelector('p')?.textContent).toBe('Open 8:30-12:15, start 8:30am.')
  })

  it('keeps a time in a heading', () => {
    renderMd('## Départ 8:30')
    expect(screen.getByRole('heading', { name: 'Départ 8:30' })).toBeTruthy()
  })

  it('keeps a time in a table cell', () => {
    renderMd('| Groupe | Départ |\n| --- | --- |\n| A | 8:30 |')
    expect(screen.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['A', '8:30'])
  })

  it('keeps a time in the label of a link', () => {
    renderMd('[RDV 8:30](https://example.org)')
    expect(screen.getByRole('link', { name: 'RDV 8:30' })).toHaveAttribute(
      'href',
      'https://example.org'
    )
  })

  it('keeps a word glued after a link, and the link whole', () => {
    const { container } = renderMd('Voir [le site](https://example.org):ici')
    expect(screen.getByRole('link', { name: 'le site' })).toHaveAttribute(
      'href',
      'https://example.org'
    )
    expect(container.querySelector('p')?.textContent).toBe('Voir le site:ici')
  })

  it('keeps a colon and a space after a link', () => {
    const { container } = renderMd('[lien](https://example.org): suite')
    expect(screen.getByRole('link', { name: 'lien' })).toHaveAttribute(
      'href',
      'https://example.org'
    )
    expect(container.querySelector('p')?.textContent).toBe('lien: suite')
  })

  it('keeps an URL with a port as one link', () => {
    renderMd('https://example.org:8080/a')
    expect(screen.getByRole('link', { name: 'https://example.org:8080/a' })).toHaveAttribute(
      'href',
      'https://example.org:8080/a'
    )
  })

  it('leaves emoji shortcodes as written', () => {
    const { container } = renderMd('Bravo :tada: et :+1:')
    expect(container.querySelector('p')?.textContent).toBe('Bravo :tada: et :+1:')
  })

  it('still renders an ::asset picture beside a time', () => {
    assetImage.mockClear()
    const { container } = renderMd('Départ 8:30.\n\n::asset{id="a1" size="medium" alt="Le col"}')
    expect(assetImage).toHaveBeenCalled()
    expect(assetImage.mock.calls[0][0].assetId).toBe('a1')
    expect(container.querySelector('p')?.textContent).toBe('Départ 8:30.')
  })
})

describe('MarkdownDisplay tasks (WEB-374)', () => {
  it('shows a task with its box, without a bullet', () => {
    renderMd('- [ ] Pompe\n- [x] Clés')
    const boxes = screen.getAllByRole('checkbox') as HTMLInputElement[]
    expect(boxes.map((box) => [box.checked, box.disabled])).toEqual([
      [false, true],
      [true, true],
    ])
    expect(boxes[0].closest('li')!.style.listStyle).toBe('none')
  })
})

describe('MarkdownDisplay line breaks (WEB-416)', () => {
  /** The shown text, a `<br>` as « ⏎ ». */
  const shown = (element: Element | null) => {
    const copy = element!.cloneNode(true) as Element
    copy.querySelectorAll('br').forEach((br) => br.replaceWith('⏎'))
    return copy.textContent!.replace(/⏎\s*/g, '⏎').trim()
  }

  it.each([
    ['un\ndeux\ntrois', 'un⏎deux⏎trois'],
    ['un\r\ndeux', 'un⏎deux'],
    ['un\\\ndeux', 'un⏎deux'],
    ['un  \ndeux', 'un⏎deux'],
    ['**un**\n**deux**', 'un⏎deux'],
    ['**un\ndeux**', 'un⏎deux'],
    ['Départ 8:30\nRetour 12:15\nfin', 'Départ 8:30⏎Retour 12:15⏎fin'],
  ])('shows %j on as many lines', (markdown, expected) => {
    const { container } = renderMd(markdown)
    expect(shown(container.querySelector('p'))).toBe(expected)
  })

  it('does so in a list and in a quote', () => {
    const { container } = renderMd('- un\n  suite\n- deux\n\n> trois\n> quatre')
    expect([...container.querySelectorAll('li')].map(shown)).toEqual(['un⏎suite', 'deux'])
    expect(shown(container.querySelector('blockquote'))).toBe('trois⏎quatre')
  })

  it('leaves code, headings and separate paragraphs alone', () => {
    const { container } = renderMd('```js\nun\ndeux\n```\n\nTrois\nquatre\n===\n\ncinq\n\nsix')
    expect(container.querySelector('br')).toBeNull()
    expect(container.querySelector('pre')?.textContent).toBe('un\ndeux\n')
    expect(screen.getByRole('heading', { name: /^Trois\s+quatre$/ })).toBeTruthy()
  })

  it('adds no empty line beside a picture', () => {
    const { container } = renderMd('un\n![col](/a.jpg)\ndeux\ntrois')
    expect(container.querySelector('img')).toBeTruthy()
    expect(container.querySelectorAll('br')).toHaveLength(1)
  })

  it('shows no backslash for a line break in preview, and keeps a written one', () => {
    const { container } = renderMd('un\\\ndeux', { preview: true })
    expect(container.querySelector('p')?.textContent).toBe('un\ndeux')
    renderMd('a\\\\\nb', { preview: true })
    expect(screen.getByText(/^a\\+\s*b$/)).toBeTruthy()
  })
})
