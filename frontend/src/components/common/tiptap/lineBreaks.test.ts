import { Editor } from '@tiptap/core'
import { afterEach, describe, expect, it } from 'vitest'
import { AssetNodeBase } from './AssetNodeBase'
import { markdownEditorExtensions } from './markdownExtensions'
import { markdownToEditor } from './markdownUtils'
import { TableRails } from './tables'

// docs/LEDGER_*.md WEB-416: a text written elsewhere keeps its single line breaks.

const editors: Editor[] = []

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy()
})

/** What the editor writes for a text it reads. */
function rewrite(markdown: string): string {
  const editor = new Editor({
    extensions: [
      ...markdownEditorExtensions({ placeholder: '', resizableTables: false }),
      AssetNodeBase,
      TableRails,
    ],
  })
  editors.push(editor)
  editor.commands.setContent(markdownToEditor(markdown), { emitUpdate: false })
  return (editor.storage as unknown as { markdown: { getMarkdown(): string } }).markdown
    .getMarkdown()
    .trimEnd()
}

const TABLE = '| a | b |\n| --- | --- |\n| c | d |'
const IMAGE = '::asset{id="a1" alt="Le col"}'
const IMAGE_2 = '::asset{id="a2"}'

describe('single line breaks', () => {
  it.each([
    ['a paragraph', 'un\ndeux', 'un\\\ndeux'],
    ['three lines', 'un\ndeux\ntrois', 'un\\\ndeux\\\ntrois'],
    ['CRLF', 'un\r\ndeux', 'un\\\ndeux'],
    ["the editor's own form", 'un\\\ndeux', 'un\\\ndeux'],
    ["biketeam's form", 'un  \ndeux', 'un\\\ndeux'],
    ['bold on both sides', '**un**\n**deux**', '**un**\\\n**deux**'],
    ['bold across', '**un\ndeux**', '**un\\\ndeux**'],
    [
      'a link',
      '[un](https://example.org)\n[deux](https://example.org)',
      '[un](https://example.org)\\\n[deux](https://example.org)',
    ],
    ['a list', '- un\n  suite\n- deux', '- un\\\n  suite\n- deux'],
    ['a list, unindented', '- un\nsuite\n- deux', '- un\\\n  suite\n- deux'],
    ['a nested list', '- un\n  - deux\n    suite', '- un\n  - deux\\\n    suite'],
    ['a list from 3', '3. un\n   suite\n4. deux', '3. un\\\n   suite\n4. deux'],
    ['a loose list', '- un\n  suite\n\n- deux', '- un\\\n  suite\n\n- deux'],
    ['tasks', '- [ ] un\n  suite\n- [x] deux', '- [ ] un\\\n  suite\n- [x] deux'],
    ['a quote', '> un\n> deux', '> un\\\n> deux'],
    ['a quote, lazy', '> un\ndeux', '> un\\\n> deux'],
    ['a list in a quote', '> - un\n>   suite\n> - deux', '> - un\\\n>   suite\n> - deux'],
    ['a table', TABLE, TABLE],
    [
      'a table between paragraphs',
      `un\ndeux\n\n${TABLE}\n\ntrois\nquatre`,
      `un\\\ndeux\n\n${TABLE}\n\ntrois\\\nquatre`,
    ],
    ['an underlined heading', 'Un\ndeux\n===', '# Un deux'],
    ['an underlined heading, hard break', 'Un\\\ndeux\n---', '## Un deux'],
  ])('keeps them in %s, then reads its own text back', (_, markdown, written) => {
    expect(rewrite(markdown)).toBe(written)
    expect(rewrite(written)).toBe(written)
  })

  it('leaves a raw table as it was', () => {
    const written = rewrite('<table><tr><td><p>un</p><p>deux</p></td></tr></table>')
    expect(written).toContain('<table')
    expect(rewrite(written)).toBe(written)
  })

  // The editor has no code block: the block is lost, not its lines.
  it.each(['```\nun\ndeux\n```', '```js\nun\ndeux\n```'])('joins no line of code: %j', (code) => {
    expect(rewrite(code)).toMatch(/un`?\\?\n`?deux/)
  })
})

describe('text right under an image', () => {
  it.each([
    ['a paragraph', `${IMAGE}\naprès **gras**\nfin`, `${IMAGE}\n\naprès **gras**\\\nfin`],
    ['CRLF', `${IMAGE}\r\naprès **gras**\r\nfin`, `${IMAGE}\n\naprès **gras**\\\nfin`],
    ['two images', `${IMAGE}\n${IMAGE_2}\naprès\nfin`, `${IMAGE}\n\n${IMAGE_2}\n\naprès\\\nfin`],
    ['a list under it', `${IMAGE}\n- un\n- deux`, `${IMAGE}\n\n- un\n- deux`],
    ['a quote under it', `${IMAGE}\n> un\n> deux`, `${IMAGE}\n\n> un\\\n> deux`],
  ])('keeps its breaks and formatting: %s', (_, markdown, written) => {
    expect(rewrite(markdown)).toBe(written)
    expect(rewrite(written)).toBe(written)
  })

  it('in a list, and the next item stays tight', () => {
    const written = `- un\n\n  ${IMAGE}\n\n  après **gras**\\\n  fin\n\n- deux`
    expect(rewrite(`- un\n  ${IMAGE}\n  après **gras**\n  fin\n- deux`)).toBe(written)
    expect(rewrite(written)).toBe(written)
    expect(rewrite(`- un\n  ${IMAGE}\n- deux\n- trois`)).toBe(
      `- un\n\n  ${IMAGE}\n\n- deux\n- trois`
    )
  })

  // The image ends the quote and opens a second one: `AssetNodeBase` writes its blank line bare.
  it('in a quote', () => {
    const written = `> avant\n>\n> ${IMAGE}\n\n> après **gras**\\\n> fin`
    expect(rewrite(`> avant\n> ${IMAGE}\n> après **gras**\n> fin`)).toBe(written)
    expect(rewrite(written)).toContain('> après **gras**\\\n> fin')
    expect(rewrite(`> ${IMAGE}\naprès\nfin`)).toContain('\n\naprès\\\nfin')
  })
})
