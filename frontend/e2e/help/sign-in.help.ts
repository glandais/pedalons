import { test } from './capture'

/** The captures of « Créer un compte et se connecter » (content/sign-in.*.md). */
test('sign-in', async ({ page, label, shot }) => {
  await page.goto('/connexion')
  const signUp = page
    .getByRole('main')
    .getByText(label('auth.login.methods.register'), { exact: true })
  const card = page
    .locator('.mantine-Paper-root')
    .filter({ has: page.getByRole('textbox').first() })
  await shot('sign-in-login', {
    region: card,
    padding: 0,
    highlight: [
      signUp,
      page.getByRole('button', { name: label('auth.login.methods.passkey') }),
      page.getByRole('button', { name: label('auth.login.methods.otp') }),
    ],
  })

  await signUp.click()
  await page
    .getByRole('textbox', { name: label('auth.form.email') })
    .fill('camille.martin@example.com')
  await page.getByRole('textbox', { name: label('auth.form.displayName') }).fill('Camille Martin')
  await page.getByRole('checkbox').first().check()
  await shot('sign-in-register', {
    region: card,
    padding: 0,
    highlight: page.getByRole('button', { name: label('auth.register.button'), exact: true }),
  })
})
