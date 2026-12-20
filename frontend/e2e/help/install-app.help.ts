import { test } from './capture'

/** The captures of « Installer l'application » (content/install-app.*.md). */
test('install-app', async ({ page, label, signInAs, shot }) => {
  await signInAs('viewer')
  // The browser's offer, as Chrome makes it once the site qualifies: a test browser never does.
  await page.addInitScript(() => {
    addEventListener('load', () =>
      setTimeout(() => {
        const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
          platforms: ['web'],
          prompt: () => Promise.resolve(),
          userChoice: new Promise(() => {}),
        })
        dispatchEvent(offer)
      }, 300)
    )
  })

  await page.goto('/applications')
  const main = page.getByRole('main')
  const card = (title: string) =>
    main.locator('.mantine-Paper-root, .mantine-Card-root').filter({
      has: page.getByRole('heading', { name: title, exact: true }),
    })
  const web = card(label('apps.web.title')).last()
  const mobile = card(label('apps.mobile.title')).last()
  const install = web.getByRole('button', { name: label('install.action'), exact: true })
  await install.waitFor()
  await shot('install-app-apps', {
    region: [web, mobile],
    highlight: install,
  })

  // On a phone, the banner at the top of every page.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const banner = main.locator('.mantine-Alert-root').filter({
    hasText: label('install.banner.title', { appName: 'Pédalons' }),
  })
  const installNow = banner.getByRole('button', { name: label('install.action'), exact: true })
  await installNow.waitFor()
  await shot('install-app-banner', {
    region: banner,
    highlight: installNow,
    // Clear of the line under the site's header.
    padding: { top: 6, right: 16, bottom: 16, left: 16 },
  })
})
