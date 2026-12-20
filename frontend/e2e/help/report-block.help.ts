import { test } from './capture'
import { ridePath } from '../support/rides'

/** The captures of « Signaler ou bloquer » (content/report-block.*.md). */
test('report-block', async ({ page, language, club, label, signInAs, shot }) => {
  await signInAs('viewer')
  await page.goto(ridePath(club.team, club.ride))
  // Thomas's comment is the first of the thread.
  const menuOf = { name: label('moderation.menu.ariaLabel') }
  const comment = page
    .getByRole('main')
    .locator('div')
    .filter({
      hasText: language === 'fr' ? /Je prends le groupe rapide/ : /I'll lead the fast group/,
    })
    .filter({ has: page.getByRole('button', menuOf) })
    .last()
  const more = comment.getByRole('button', menuOf).first()
  await more.click()
  const menu = page.getByRole('menu')
  await menu.waitFor()
  // The avatar sits left of the comment's own block; the replies that follow are left out, the
  // menu covers their top.
  await shot('report-block-menu', {
    region: [comment, menu],
    padding: { left: 56 },
    highlight: more,
    hide: comment.locator(
      'xpath=../following-sibling::* | ../../following-sibling::* | ../../../following-sibling::*'
    ),
  })

  await page.getByRole('menuitem', { name: label('moderation.report.menu') }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('radio').first().check()
  await shot('report-block-form', {
    region: dialog,
    padding: 16,
    isolate: true,
    highlight: dialog.getByRole('button', { name: label('moderation.report.submit') }),
  })
})
