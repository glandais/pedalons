import { test } from './capture'

/** The captures of « Régler ses notifications » (content/notifications.*.md). */
test('notifications', async ({ page, club, label, signInAs, shot }) => {
  await signInAs('viewer')
  await page.goto('/notifications')
  const settings = page.getByRole('link', { name: label('notifications.actions.settings') })
  await settings.waitFor()
  await shot('notifications-inbox', {
    region: [page.getByRole('heading', { level: 1 }), settings, page.getByText(club.name).nth(4)],
    highlight: settings,
  })

  // A browser without a window refuses notifications; a reader's has not been asked yet.
  await page.addInitScript(() =>
    Object.defineProperty(Notification, 'permission', { get: () => 'default' })
  )
  await page.goto('/profil/notifications')
  const matrix = page.getByText(label('notifications.preferences.matrix.title'))
  await matrix.waitFor()
  const enable = page.getByRole('button', { name: label('notifications.webPush.enable') })
  await shot('notifications-settings', {
    region: [
      page.locator('.mantine-Paper-root').filter({ has: enable }),
      page.getByRole('row').nth(8),
    ],
    highlight: [enable, page.getByRole('checkbox').first()],
  })
})
