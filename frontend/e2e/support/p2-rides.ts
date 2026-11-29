import type { Locator, Page } from '@playwright/test'
import { monthName, openPicker, parisWallClock, pickerText, type WallClock } from './dates'
import { expect } from './fixtures'

/**
 * Sets an empty DateTimePicker (`field`: its button) to `when`, a day that may be BEFORE today's
 * month: scheduled-publication.ts's driver only pages forward. An unset picker opens on today's
 * month. (docs/LEDGER_*.md WEB-7)
 */
export async function pickIntoEmptyPickerEitherWay(page: Page, field: Locator, when: WallClock) {
  await expect(field, 'the picker starts empty').toHaveText('')
  const today = parisWallClock(new Date())
  const months = when.year * 12 + when.month - (today.year * 12 + today.month)
  const dropdown = await openPicker(page, field)
  const direction = months >= 0 ? 'next' : 'previous'
  for (let i = 0; i < Math.abs(months); i++)
    await dropdown.locator(`button[data-direction="${direction}"]`).click()
  const names = ['fr-FR', 'en-US'].map((locale) => monthName(when.month, locale)).join('|')
  await dropdown
    .getByRole('button', { name: new RegExp(`^${when.day} (${names}) ${when.year}$`, 'i') })
    .click()
  const spinbuttons = dropdown.getByRole('spinbutton')
  await expect(spinbuttons).toHaveCount(2)
  await spinbuttons.nth(0).fill(String(when.hour).padStart(2, '0'))
  await spinbuttons.nth(1).fill(String(when.minute).padStart(2, '0'))
  await spinbuttons.nth(1).press('Enter')
  await expect(dropdown).toBeHidden()
  await expect(field).toHaveText(pickerText(when))
}
