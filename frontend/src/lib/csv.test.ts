import { describe, expect, it } from 'vitest'
import { csvCell, toCsv } from './csv'

/** A quoted field as a spreadsheet reads it back. */
const read = (cell: string) => cell.slice(1, -1).replace(/""/g, '"')

describe('csvCell', () => {
  it.each(['=1+1', '+33 6 12 34 56 78', '-x', '@x', '  =x', '＝x', '＋x', '－x', '＠x', '\tx'])(
    'neutralises %j with an apostrophe',
    (name) => {
      expect(read(csvCell(name))).toBe(`'${name}`)
    }
  )

  it.each(['\u200B', '\u00AD', '\u202E', '\u0085', '\u0000', '\u0001', ' \u200B '])(
    'sees the formula behind the invisible %j',
    (hidden) => {
      expect(read(csvCell(`${hidden}=1+1`))).toBe(`'${hidden}=1+1`)
    }
  )

  it.each([
    ['\rx', "' x"],
    ['\nx', "' x"],
    ['a\r\nb\nc', 'a b c'],
  ])('leaves no line break in %j', (name, expected) => {
    expect(read(csvCell(name))).toBe(expected)
  })

  it.each(['Jean-Marc', "L'Hôte", 'D"Arc', 'a;b,c', 'x=1'])('gives %j back intact', (name) => {
    expect(read(csvCell(name))).toBe(name)
  })
})

describe('toCsv', () => {
  it('starts with one byte order mark and ends every line with CRLF', () => {
    const csv = toCsv(
      [
        ['Nom', 'Rôle'],
        ['Zoé', ''],
      ],
      ';'
    )
    expect(csv).toBe('\uFEFF"Nom";"Rôle"\r\n"Zoé";""\r\n')
    expect(csv.split('\uFEFF')).toHaveLength(2)
  })

  it('separates with the character it is given', () => {
    expect(toCsv([['a', 'b']], ',')).toBe('\uFEFF"a","b"\r\n')
  })
})
