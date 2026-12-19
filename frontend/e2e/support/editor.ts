import { expect, type Locator, type Page } from '@playwright/test'
import type { AssetDto } from '../../src/api/dto'
import { solidPng } from './ads'

/**
 * The rich-text editor every form shares (MediaEditor → MarkdownEditor, Tiptap underneath): finding
 * it, typing into it, its toolbar, adding a picture through it.
 */

/**
 * The labels the forms give their editor: most say « Description »; the team form and the team
 * page form name it after their placeholder.
 */
export const EDITOR_LABEL = {
  description: 'Description',
  team: 'Décrivez votre équipe, votre style de cyclisme ou votre communauté...',
  teamPage: 'Rédigez le contenu de votre page ici...',
} as const

/**
 * The editor's editable area within `scope` (a form, or the page's main): the contenteditable
 * textbox, by the accessible name its form gives it (MarkdownEditor's `ariaLabel`, pinned in
 * flow-team.e2e.ts).
 */
export const richText = (scope: Locator | Page, name: string = EDITOR_LABEL.description) =>
  scope.getByRole('textbox', { name, exact: true })

/**
 * Caret keys that mean the same on every platform the suite runs on. Chromium follows the host's
 * editing conventions: on macOS Home and End only scroll, and Shift+Home selects up to the start
 * of the document.
 */
const MAC = process.platform === 'darwin'
export const KEY = {
  lineEnd: MAC ? 'Meta+ArrowRight' : 'End',
  documentEnd: MAC ? 'Meta+ArrowDown' : 'Control+End',
} as const

/**
 * Puts the caret at the end of the block it is in, pressing `key` (a {@link KEY}, idempotent there)
 * until the editor's **own** selection — ProseMirror's state, which Enter and typing act on — says
 * so. The DOM's selection is not enough: for 20 ms after a focus (more under load) ProseMirror
 * writes its state's selection back into the DOM if it has not read the DOM's yet, undoing a key
 * pressed in between (prosemirror-view, `handlers.focus`); Tiptap's `focus()` does the same one
 * animation frame later.
 */
export async function caretToBlockEnd(page: Page, editor: Locator, key: string) {
  const atBlockEnd = () =>
    editor.evaluate((element) => {
      type Resolved = { parentOffset: number; parent: { content: { size: number } } }
      const { selection } = (
        element as HTMLElement & {
          editor: { state: { selection: { empty: boolean; $from: Resolved } } }
        }
      ).editor.state
      const { $from } = selection
      return selection.empty && $from.parentOffset === $from.parent.content.size
    })
  await expect(async () => {
    if (!(await atBlockEnd())) await page.keyboard.press(key)
    expect(await atBlockEnd(), 'the caret is at the end of its block').toBe(true)
  }).toPass()
}

/**
 * Replaces the editor's whole content with `text`, typed as a user would (plain words: its markdown
 * is itself).
 */
export async function typeRichText(
  scope: Locator,
  text: string,
  name: string = EDITOR_LABEL.description
) {
  const editor = richText(scope, name)
  // useEditor() only creates the editor on the client: once it is in the DOM, it is live.
  await expect(editor).toBeVisible()
  await editor.click()
  await editor.press('ControlOrMeta+a')
  await editor.press('Delete')
  await editor.pressSequentially(text)
  await expect(editor).toHaveText(text)
}

/** A toolbar control of the editor, by its label (Mantine's own, in English: « Bold », « Link »…). */
export const toolbarButton = (scope: Locator, name: string) =>
  scope.getByRole('button', { name, exact: true })

/**
 * Adds a picture through the editor's « Image » toolbar control, the way a user does, waits until
 * the editor shows it (its alt is the file name without the extension), and returns the asset the
 * upload created.
 */
export async function addImage(
  page: Page,
  scope: Locator,
  name: string,
  colour: [number, number, number],
  [width, height]: [number, number] = [320, 240]
): Promise<AssetDto> {
  const upload = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && /\/api\/teams\/[^/]+\/assets/.test(response.url())
  )
  const chooser = page.waitForEvent('filechooser')
  await toolbarButton(scope, 'Image').click()
  await (
    await chooser
  ).setFiles({ name, mimeType: 'image/png', buffer: solidPng(width, height, colour) })
  const response = await upload
  expect(response.ok(), `upload of ${name}`).toBe(true)
  await expect(richText(scope).getByRole('img', { name: name.replace(/\.png$/, '') })).toBeVisible()
  return (await response.json()) as AssetDto
}
