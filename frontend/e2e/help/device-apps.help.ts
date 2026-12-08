import { apiDelete, type AuthResponse } from '../support/api'
import { pairDevice, pairedDevices, startDeviceFlow } from '../support/device'
import { test } from './capture'

/** The captures of « Installer Pédalons sur un Karoo ou un Garmin » (content/device-apps.*.md). */
test('device-apps', async ({ page, label, signInAs, shot }) => {
  const viewer = await signInAs('viewer')
  await unpairAll(viewer)

  const { userCode } = await startDeviceFlow('karoo')
  await page.goto(`/karoo?code=${userCode}`)
  const authorize = page.getByRole('button', { name: label('device.confirm.authorize') })
  await authorize.waitFor()
  await shot('device-apps-authorize', {
    region: page.locator('.mantine-Paper-root').filter({ has: authorize }),
    highlight: authorize,
  })

  await pairDevice(viewer, 'karoo')
  await page.goto('/profil/appareils')
  const unpair = page.getByRole('button', { name: label('gps.devices.unpair') })
  await unpair.waitFor()
  await shot('device-apps-paired', {
    region: page.locator('.mantine-Paper-root').filter({ has: unpair }).first(),
    highlight: unpair,
  })
  await unpairAll(viewer)
})

async function unpairAll(who: AuthResponse) {
  for (const { id } of await pairedDevices(who)) await apiDelete(who, `/api/users/me/devices/${id}`)
}
