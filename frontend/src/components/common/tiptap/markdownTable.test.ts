import { Editor, type JSONContent } from '@tiptap/core'
import { afterEach, describe, expect, it } from 'vitest'
import { AssetNodeBase } from './AssetNodeBase'
import { markdownEditorExtensions } from './markdownExtensions'
import { markdownToEditor } from './markdownUtils'

// docs/LEDGER_*.md WEB-308: a « | » typed in a cell stays in that cell once written and read back.

const editors: Editor[] = []

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy()
})

function open(markdown: string): Editor {
  const editor = new Editor({
    extensions: [
      ...markdownEditorExtensions({ placeholder: '', resizableTables: false }),
      AssetNodeBase,
    ],
  })
  editors.push(editor)
  editor.commands.setContent(markdownToEditor(markdown), { emitUpdate: false })
  return editor
}

const markdownOf = (editor: Editor): string =>
  (editor.storage as unknown as { markdown: { getMarkdown(): string } }).markdown
    .getMarkdown()
    .trimEnd()

/** A two-column table whose cell « c » holds [content]. */
function tableWith(content: JSONContent[]): JSONContent {
  const cell = (type: string, inline: JSONContent[]): JSONContent => ({
    type,
    content: [{ type: 'paragraph', content: inline }],
  })
  const text = (value: string): JSONContent[] => [{ type: 'text', text: value }]
  return {
    type: 'doc',
    content: [
      {
        type: 'table',
        content: [
          {
            type: 'tableRow',
            content: [cell('tableHeader', text('a')), cell('tableHeader', text('b'))],
          },
          {
            type: 'tableRow',
            content: [cell('tableCell', content), cell('tableCell', text('d'))],
          },
        ],
      },
    ],
  }
}

/** Writes [doc], reads it back: the cells must hold the same thing. */
function roundTrip(doc: JSONContent): string {
  const editor = open('')
  editor.commands.setContent(doc, { emitUpdate: false })
  const written = markdownOf(editor)
  const back = open(written)
  expect(back.getJSON()).toEqual(editor.getJSON())
  return written
}

describe('a « | » in a cell (WEB-308)', () => {
  it('is escaped in plain text', () => {
    const written = roundTrip(tableWith([{ type: 'text', text: 'x | y' }]))
    expect(written).toBe('| a | b |\n| --- | --- |\n| x \\| y | d |')
  })

  it('is escaped in code', () => {
    const written = roundTrip(tableWith([{ type: 'text', text: 'a|b', marks: [{ type: 'code' }] }]))
    expect(written).toContain('| `a\\|b` | d |')
  })

  it('is escaped in a link and its address', () => {
    const editor = open('')
    editor.commands.setContent(
      tableWith([
        {
          type: 'text',
          text: 'p|q',
          marks: [{ type: 'link', attrs: { href: 'https://example.org/?a=1|2' } }],
        },
      ]),
      { emitUpdate: false }
    )
    const written = markdownOf(editor)
    expect(written).toContain('| [p\\|q](https://example.org/?a=1\\|2) | d |')
    // Read back, the cell holds the link whole; markdown-it writes the address's « | » `%7C`, as
    // it does outside a table.
    const back = open(written)
    expect(back.getText()).toContain('p|q')
    let href = ''
    back.state.doc.descendants((node) => {
      const link = node.marks.find((mark) => mark.type.name === 'link')
      if (link) href = link.attrs.href
    })
    expect(decodeURI(href)).toBe('https://example.org/?a=1|2')
  })

  it.each([
    ['bold', 'bold', '**x \\| y**'],
    ['italic', 'italic', '*x \\| y*'],
    ['strike', 'strike', '~~x \\| y~~'],
  ])('is escaped in %s ending its cell', (_name, mark, expected) => {
    const written = roundTrip(tableWith([{ type: 'text', text: 'x | y', marks: [{ type: mark }] }]))
    expect(written).toBe(`| a | b |\n| --- | --- |\n| ${expected} | d |`)
  })

  it('is escaped in bold ending its cell after plain text', () => {
    const written = roundTrip(
      tableWith([
        { type: 'text', text: 'p ' },
        { type: 'text', text: 'x | y', marks: [{ type: 'bold' }] },
      ])
    )
    expect(written).toContain('| p **x \\| y** | d |')
  })

  it('moves the space ending a bold out of it, after the escape', () => {
    const editor = open('')
    editor.commands.setContent(
      tableWith([
        { type: 'text', text: 'x | y ', marks: [{ type: 'bold' }] },
        { type: 'text', text: 'z' },
      ]),
      { emitUpdate: false }
    )
    expect(markdownOf(editor)).toContain('| **x \\| y** z | d |')
  })

  it('is escaped in bold ending the last cell of a row', () => {
    const editor = open('| a | b |\n| --- | --- |\n| c | **x \\| y** |')
    const written = markdownOf(editor)
    expect(written).toBe('| a | b |\n| --- | --- |\n| c | **x \\| y** |')
    expect(open(written).getJSON()).toEqual(editor.getJSON())
  })

  it('survives a backslash before it', () => {
    roundTrip(tableWith([{ type: 'text', text: 'x\\|y' }]))
  })

  it('stays as typed outside a table', () => {
    const editor = open('x | y')
    expect(markdownOf(editor)).toBe('x | y')
  })
})

describe('the table writer', () => {
  it('writes a table without « | » as before', () => {
    const table = '| a | b |\n| --- | --- |\n| c |  |\n| **e** | f |'
    expect(markdownOf(open(table))).toBe(table)
  })

  it('keeps an escaped « | » read from a stored text', () => {
    const table = '| a | b |\n| --- | --- |\n| x \\| y | d |'
    const editor = open(table)
    expect(markdownOf(editor)).toBe(table)
    expect(editor.getText()).toContain('x | y')
  })

  it('writes a table markdown cannot hold as html, without loss', () => {
    const legacy =
      '<table>\n<tbody><tr><td><p>un</p><p>deux | trois</p></td><td><p>quatre</p></td></tr></tbody>\n</table>'
    const editor = open(legacy)
    const written = markdownOf(editor)
    expect(written).toMatch(/^<table/)
    expect(written).toContain('<p>un</p><p>deux | trois</p>')
    expect(open(written).getJSON()).toEqual(editor.getJSON())
  })
})
