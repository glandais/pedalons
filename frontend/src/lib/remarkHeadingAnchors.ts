import type { Heading, Root, RootContent } from 'mdast'
import { visit } from 'unist-util-visit'
import { createHeadingSlugger } from './headingSlug'

/** The text a heading shows: links keep their label, pictures are dropped. */
function plainText(node: RootContent | Heading): string {
  if (node.type === 'image' || node.type === 'imageReference') return ''
  if ('value' in node && typeof node.value === 'string') return node.value
  if ('children' in node) return (node.children as RootContent[]).map(plainText).join('')
  return ''
}

/**
 * Remark plugin: an `id` on each heading, from its text (docs/LEDGER_*.md WEB-370). Opt-in
 * (`MarkdownDisplay`'s `headingAnchors`), as what people write must not gain ids. The ids are those
 * `helpSearch` links to, through the same slug function.
 */
export function remarkHeadingAnchors() {
  return (tree: Root) => {
    const slug = createHeadingSlugger()
    visit(tree, 'heading', (node: Heading) => {
      node.data = {
        ...node.data,
        hProperties: { ...node.data?.hProperties, id: slug(plainText(node)) },
      }
    })
  }
}
