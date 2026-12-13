import type { Root } from 'mdast'
import type { Node } from 'unist'
import { visit } from 'unist-util-visit'
import { IMAGE_SIZES, type ImageSize, DEFAULT_IMAGE_SIZE } from './assetMarkdown'

interface DirectiveNode extends Node {
  name: string
  attributes?: Record<string, string>
  data?: {
    hName?: string
    hProperties?: Record<string, string>
  }
}

function isDirectiveNode(node: Node): node is DirectiveNode {
  return (node.type === 'leafDirective' || node.type === 'containerDirective') && 'name' in node
}

/**
 * Remark plugin to transform ::asset{} directives into renderable nodes.
 *
 * Input (in markdown):
 *   ::asset{id="abc123" size="medium" alt="My image"}
 *
 * Output (for react-markdown components):
 *   <asset-image id="abc123" size="medium" alt="My image" />
 */
export function remarkAssetDirective() {
  return (tree: Root) => {
    restoreTextDirectives(tree)
    visit(tree, (node: Node) => {
      if (!isDirectiveNode(node)) {
        return
      }

      if (node.name !== 'asset') {
        return
      }

      const attributes = node.attributes ?? {}
      const id = attributes.id
      const sizeAttr = attributes.size
      const alt = attributes.alt ?? ''

      // Validate size attribute
      const size: ImageSize =
        sizeAttr && IMAGE_SIZES.includes(sizeAttr as ImageSize)
          ? (sizeAttr as ImageSize)
          : DEFAULT_IMAGE_SIZE

      // Transform to hast node for react-markdown
      node.data = node.data ?? {}
      node.data.hName = 'asset-image'
      node.data.hProperties = {
        id: id ?? '',
        size,
        alt,
      }
    })
  }
}

interface TextDirective extends Node {
  type: 'textDirective'
  name: string
  attributes?: Record<string, string | null | undefined> | null
  children: Node[]
}

/**
 * Gives back as text what remark-directive read as a text directive: « 8:30 », « Note:important »,
 * any word after a colon. The site writes no text directive (only the `::asset` leaf), and an
 * unknown one renders as an empty block, so « leave at **8:30** » showed « 8 », then a line break.
 */
function restoreTextDirectives(tree: Root) {
  visit(tree, (node: Node, index, parent) => {
    if (node.type !== 'textDirective' || !parent || index === undefined) return
    const directive = node as TextDirective
    const text = (value: string) => ({ type: 'text', value }) as Node
    const attributes = Object.entries(directive.attributes ?? {})
      .map(([key, value]) => (value ? `${key}="${value}"` : key))
      .join(' ')
    const restored: Node[] = [
      text(`:${directive.name}`),
      ...(directive.children.length > 0 ? [text('['), ...directive.children, text(']')] : []),
      ...(attributes ? [text(`{${attributes}}`)] : []),
    ]
    ;(parent as unknown as { children: Node[] }).children.splice(index, 1, ...restored)
    return index + restored.length
  })
}
