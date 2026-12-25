import type { PhrasingContent, Root } from 'mdast'
import type { Node, Parent } from 'unist'
import { SKIP, visit } from 'unist-util-visit'

const isImage = (node: Node | undefined) =>
  node?.type === 'image' || node?.type === 'imageReference'

/**
 * Remark plugin: a single line break shows as one, as in the app and in the editor
 * (docs/LEDGER_*.md WEB-416). Without it, « Appli Android » and « Appli Garmin » written on two
 * lines read as one, until an edit elsewhere in the text turned the break into a hard one.
 *
 * Not beside a picture, which already stands on its own line, nor in a heading, where the editor
 * reads a space. Runs last: `remarkAssetDirective` gives text back.
 */
export function remarkLineBreaks() {
  return (tree: Root) => {
    visit(tree, (node: Node, index, parent: Parent | undefined) => {
      if (node.type === 'heading') return SKIP
      if (node.type !== 'text' || !parent || index === undefined) return
      const lines = (node as unknown as { value: string }).value.split(/\r\n?|\n/)
      if (lines.length === 1) return
      const last = lines.length - 1
      const nodes: PhrasingContent[] = []
      lines.forEach((value, i) => {
        if (i > 0) {
          const besideImage =
            (i === 1 && lines[0] === '' && isImage(parent.children[index - 1])) ||
            (i === last && value === '' && isImage(parent.children[index + 1]))
          nodes.push(besideImage ? { type: 'text', value: '\n' } : { type: 'break' })
        }
        if (value) nodes.push({ type: 'text', value })
      })
      parent.children.splice(index, 1, ...nodes)
      return index + nodes.length
    })
  }
}
