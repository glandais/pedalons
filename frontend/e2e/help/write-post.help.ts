import { test } from './capture'
import { demoPost } from './content'

/** The captures of « Écrire une publication » (content/write-post.*.md). */
test('write-post', async ({ page, club, language, label, signInAs, shot, openMenu }) => {
  // The form, from its text to its status, is taller than the usual window.
  await page.setViewportSize({ width: 1120, height: 1400 })
  const julien = await signInAs('julien')
  const post = await demoPost(julien, club.team, language)
  const main = page.getByRole('main')

  await page.goto(`/equipes/${club.team}/articles/${post.slug}/modifier`)
  const visibility = main.getByRole('radiogroup', { name: label('visibility.label') })
  const status = main.getByRole('radiogroup', { name: label('form.status') })
  const image = main.getByRole('button', { name: label('editor.image'), exact: true })
  const attach = main.getByRole('button', { name: label('attachments.add') })
  await status.waitFor()
  await main.locator('.ProseMirror img').waitFor()
  await shot('write-post-editor', {
    // The text is the next picture's: here, who reads it and when.
    region: [main.getByText(label('visibility.label'), { exact: true }), status],
    highlight: [visibility, status],
  })

  await shot('write-post-media', {
    // The whole card of the attachments, its bottom border too.
    region: [
      main.locator('.mantine-RichTextEditor-root, .ProseMirror').first(),
      attach.locator('xpath=ancestor::*[contains(@class, "mantine-Paper-root")][1]'),
    ],
    highlight: [image, attach],
  })

  // The menu of a published post.
  await page.goto(`/equipes/${club.team}/articles/${club.posts[0]}`)
  const menu = await openMenu()
  await shot('write-post-menu', {
    region: [main.getByRole('heading', { level: 1 }), menu],
    highlight: menu,
  })
})
