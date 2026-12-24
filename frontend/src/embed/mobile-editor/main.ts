/**
 * The site's markdown editor, without React, for the mobile app to embed in a WebView.
 *
 * Built by `pnpm build:mobile-editor` into `mobile/assets/editor/`. The schema and the markdown
 * serializer are the site's own (`markdownEditorExtensions`, `AssetNodeBase`, `markdownToEditor`):
 * the app writes exactly the markdown the site writes, so neither client rewrites the other's text.
 *
 * The page knows no token and no URL: Flutter drives it through `window.pedalons` and hears back on
 * the `PedalonsBridge` JavaScript channel. Images come back as data URLs fetched by the app with its
 * own credentials.
 */
import './editor.css'
import { Editor } from '@tiptap/core'
import { NodeSelection, Selection, TextSelection } from '@tiptap/pm/state'
import { CellSelection, isInTable } from '@tiptap/pm/tables'
import { AssetNodeBase } from '@/components/common/tiptap/AssetNodeBase'
import { markdownEditorExtensions } from '@/components/common/tiptap/markdownExtensions'
import { markdownToEditor } from '@/components/common/tiptap/markdownUtils'
import {
  ASSET_DIRECTIVE_REGEX,
  IMAGE_SIZES,
  getImageSizeWidth,
  parseAssetDirective,
  parseDirectiveAttributes,
  type ImageSize,
} from '@/lib/assetMarkdown'
import { TableRails, runTableCommand, tableState } from '@/components/common/tiptap/tables'

type AssetRef = { id: string; imageUrl?: string | null; url?: string | null }

type Theme = {
  text: string
  muted: string
  background: string
  border: string
  accent: string
  surface: string
  fontSize: number
}

type Outgoing =
  | { type: 'ready' }
  | { type: 'change'; markdown: string }
  | { type: 'state'; active: Record<string, boolean>; focused: boolean }
  | { type: 'image'; key: string; url: string }

declare global {
  interface Window {
    PedalonsBridge?: { postMessage(message: string): void }
    pedalons: PedalonsEditorApi
  }
}

const post = (message: Outgoing) => window.PedalonsBridge?.postMessage(JSON.stringify(message))

// ── Images ──────────────────────────────────────────────────────────────────────────────────────

let assets: AssetRef[] = []
const imageCache = new Map<string, string>()
const waiting = new Map<string, HTMLImageElement[]>()
let unresolved: { img: HTMLImageElement; assetId: string; size: ImageSize }[] = []

function requestImage(img: HTMLImageElement, assetId: string, size: ImageSize) {
  const asset = assets.find((a) => a.id === assetId)
  const url = asset?.imageUrl
    ? asset.imageUrl.replace('{size}', String(getImageSizeWidth(size)))
    : asset?.url
  if (!url) {
    // An image just uploaded: the app inserts its directive before handing over the new image
    // list (`setImages`), which retries it.
    unresolved.push({ img, assetId, size })
    return
  }
  const key = `${assetId}@${size}`
  const cached = imageCache.get(key)
  if (cached) {
    img.src = cached
    return
  }
  const list = waiting.get(key) ?? []
  list.push(img)
  waiting.set(key, list)
  if (list.length === 1) post({ type: 'image', key, url })
}

// The site's labels (`AssetNodeView`): letters, the same in every language.
const SIZE_LABELS: Record<ImageSize, string> = {
  icon: 'XS',
  thumbnail: 'S',
  medium: 'M',
  full: 'L',
}

/**
 * The shared `::asset{}` node, drawn as a plain `<figure>`. A selected image (one tap on it) shows
 * the site's size buttons under it — under rather than over, as the site does: an XS image is
 * narrower than the buttons, and a finger needs them larger than a pointer does.
 */
const AssetNode = AssetNodeBase.extend({
  addNodeView() {
    return ({ node, getPos, editor: nodeEditor }) => {
      const dom = document.createElement('figure')
      dom.className = `asset asset-${String(node.attrs.size)}`
      dom.contentEditable = 'false'
      const img = document.createElement('img')
      img.alt = String(node.attrs.alt ?? '')
      img.draggable = false
      dom.appendChild(img)
      requestImage(img, String(node.attrs.id), node.attrs.size as ImageSize)

      const controls = document.createElement('div')
      controls.className = 'asset-controls'
      for (const size of IMAGE_SIZES) {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = SIZE_LABELS[size]
        if (size === node.attrs.size) button.className = 'active'
        button.addEventListener('click', () => {
          const pos = getPos()
          if (typeof pos !== 'number') return
          // The node is drawn again at its new size; the selection stays on it.
          nodeEditor
            .chain()
            .command(({ tr }) => {
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, size })
              tr.setSelection(NodeSelection.create(tr.doc, pos))
              return true
            })
            .run()
        })
        controls.appendChild(button)
      }
      dom.appendChild(controls)

      return {
        dom,
        // The buttons are the page's, not the editor's: a tap on one must not move the selection.
        stopEvent: (event: Event) =>
          event.target instanceof Element && event.target.closest('.asset-controls') !== null,
        ignoreMutation: () => true,
      }
    }
  },
})

// ── Editor ──────────────────────────────────────────────────────────────────────────────────────

let lastEmitted = ''
let loaded = false
let placeholderText = ''

const editor = new Editor({
  element: document.getElementById('editor')!,
  extensions: [
    ...markdownEditorExtensions({ placeholder: () => placeholderText, resizableTables: false }),
    AssetNode,
    TableRails,
  ],
  editorProps: {
    // A selected image (one tap on it) is not replaced by typing: the text goes into a new
    // paragraph right after it.
    handleTextInput(view, _from, _to, text) {
      const { selection, schema, storedMarks } = view.state
      if (!(selection instanceof NodeSelection) || selection.node.type.name !== 'asset') {
        return false
      }
      const paragraph = schema.nodes.paragraph.create(
        null,
        schema.text(text, storedMarks ?? undefined)
      )
      const tr = view.state.tr.insert(selection.to, paragraph)
      tr.setSelection(TextSelection.create(tr.doc, selection.to + 1 + text.length))
      view.dispatch(tr.scrollIntoView())
      return true
    },
  },
})

const getMarkdown = (): string =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (editor.storage as any).markdown.getMarkdown()

editor.on('update', ({ transaction }) => {
  // Only what the person did (docs/LEDGER_*.md WEB-409): a transaction that changes nothing itself,
  // completed by an extension (a paragraph after a closing list when the caret moves), would post
  // the text back rewritten.
  if (!transaction.docChanged) return
  // Every edit, not debounced: the app's form reads its controller when « Enregistrer » is tapped,
  // and a pending debounce would lose the last keystrokes.
  lastEmitted = getMarkdown()
  post({ type: 'change', markdown: lastEmitted })
})

const STATE_NAMES = ['bold', 'italic', 'strike', 'bulletList', 'orderedList', 'blockquote', 'link']
function sendState() {
  const active: Record<string, boolean> = {}
  for (const name of STATE_NAMES) active[name] = editor.isActive(name)
  active.heading = editor.isActive('heading', { level: 2 })
  Object.assign(active, tableState(editor.state))
  post({ type: 'state', active, focused: editor.isFocused })
}
// The app shrinks the WebView while the keyboard is open: the caret must stay in what is left.
window.addEventListener('resize', () => {
  if (editor.isFocused) editor.commands.scrollIntoView()
})

editor.on('transaction', sendState)
editor.on('focus', sendState)
editor.on('blur', sendState)

/**
 * The toolbar's buttons target text. Outside of it (an image selected, an editor never touched,
 * whose selection then sits on the last node), the caret first goes to the nearest text after the
 * selection — otherwise bold would apply to nothing and the next keystroke replace the image.
 */
function ensureTextCaret() {
  const { selection, doc } = editor.state
  if (selection instanceof TextSelection || selection instanceof CellSelection) return
  const near = Selection.near(doc.resolve(selection.to), 1)
  if (near instanceof TextSelection) editor.commands.setTextSelection(near.from)
  else editor.commands.insertContentAt(selection.to, { type: 'paragraph' })
}

function applyTheme(theme: Theme) {
  const root = document.documentElement.style
  root.setProperty('--text', theme.text)
  root.setProperty('--muted', theme.muted)
  root.setProperty('--background', theme.background)
  root.setProperty('--border', theme.border)
  root.setProperty('--accent', theme.accent)
  root.setProperty('--surface', theme.surface)
  root.setProperty('--font-size', `${theme.fontSize}px`)
}

let linkRange: { from: number; to: number } | null = null

const api = {
  /** Replaces the whole text — the first load, or a change made outside the editor. */
  load(markdown: string, images: AssetRef[], placeholder: string, theme: Theme | null) {
    assets = images
    if (theme) applyTheme(theme)
    placeholderText = placeholder
    // The text this editor just wrote, coming back through the app's controller.
    if (loaded && markdown === lastEmitted) return
    loaded = true
    lastEmitted = markdown
    editor.commands.setContent(markdownToEditor(markdown), { emitUpdate: false })
  },
  /** The theme or the text size changed while the editor is open: only the colours and the size. */
  setTheme(theme: Theme) {
    applyTheme(theme)
  },
  /** The text's images changed (one uploaded): only the lookup table, never the text. */
  setImages(images: AssetRef[]) {
    assets = images
    const retry = unresolved.filter((u) => u.img.isConnected)
    unresolved = []
    for (const u of retry) requestImage(u.img, u.assetId, u.size)
  },
  image(key: string, dataUrl: string) {
    imageCache.set(key, dataUrl)
    for (const img of waiting.get(key) ?? []) img.src = dataUrl
    waiting.delete(key)
  },
  setEditable(editable: boolean) {
    editor.setEditable(editable, false)
  },
  /** Inserts what the app's image action returned: one `::asset{}` directive. */
  insertDirective(directive: string) {
    const match = new RegExp(ASSET_DIRECTIVE_REGEX.source).exec(directive)
    const parsed = match ? parseAssetDirective(parseDirectiveAttributes(match[1])) : null
    // A cell holds no image in markdown.
    if (!parsed || isInTable(editor.state)) return
    ensureTextCaret()
    editor
      .chain()
      .focus()
      .insertAsset({ id: parsed.assetId, alt: parsed.alt, size: parsed.size })
      .run()
  },
  /** What the link sheet needs: the selected text, and the address of a link under the caret. */
  linkContext(): string {
    // A caret in a link stands for the whole link: its text is kept, its address changed.
    if (editor.state.selection.empty && editor.isActive('link')) {
      editor.commands.extendMarkRange('link')
    }
    const { from, to } = editor.state.selection
    // The sheet takes the focus, and the WebView's blur can collapse the selection: `setLink` puts
    // this one back.
    linkRange = { from, to }
    const text = editor.state.doc.textBetween(from, to, ' ')
    const href = editor.isActive('link') ? String(editor.getAttributes('link').href ?? '') : ''
    return JSON.stringify({ text, href })
  },
  /**
   * A selection becomes the link, its text kept; a caret in a link changes that link's address;
   * otherwise the link is inserted, its text the label (or the address).
   */
  setLink(url: string, label: string) {
    if (linkRange) editor.commands.setTextSelection(linkRange)
    linkRange = null
    ensureTextCaret()
    const { empty } = editor.state.selection
    const chain = editor.chain().focus()
    if (empty && !editor.isActive('link')) {
      chain
        .insertContent({
          type: 'text',
          text: label || url,
          marks: [{ type: 'link', attrs: { href: url } }],
        })
        .run()
    } else {
      chain.extendMarkRange('link').setLink({ href: url }).run()
    }
  },
  cmd(name: string) {
    const handled = runTableCommand(editor, name)
    if (handled !== null) return handled
    if (name !== 'undo' && name !== 'redo') ensureTextCaret()
    const chain = editor.chain().focus()
    switch (name) {
      case 'bold':
        return chain.toggleBold().run()
      case 'italic':
        return chain.toggleItalic().run()
      case 'strike':
        return chain.toggleStrike().run()
      case 'heading':
        return chain.toggleHeading({ level: 2 }).run()
      case 'bulletList':
        return chain.toggleBulletList().run()
      case 'orderedList':
        return chain.toggleOrderedList().run()
      case 'blockquote':
        return chain.toggleBlockquote().run()
      case 'undo':
        return chain.undo().run()
      case 'redo':
        return chain.redo().run()
    }
    return false
  },
  blur() {
    editor.commands.blur()
  },
  /** The caret at the end of the text: the app opens the editor to write. */
  focusEnd() {
    editor.commands.focus('end')
  },
}

export type PedalonsEditorApi = typeof api

window.pedalons = api
post({ type: 'ready' })
