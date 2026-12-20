import { test } from './capture'

/** The captures of « Annoncer dans Slack, Discord ou Mattermost » (content/webhook.*.md): the hook is answers.ts'. */
test('webhook', async ({ page, label, signInAs, shot, openInTeam }) => {
  await signInAs('julien')
  await openInTeam('/admin/parametres')
  const main = page.getByRole('main')
  const title = main.getByRole('heading', {
    name: label('teams.settings.webhook.title'),
    exact: true,
  })
  const section = title.locator('..')
  const save = section.getByRole('button', { name: label('actions.save'), exact: true })
  const test = section.getByRole('button', { name: label('teams.settings.webhook.test') })
  await test.waitFor()
  await shot('webhook-form', {
    // The whole section: its introduction under the title, then its buttons.
    region: section,
    highlight: [section.getByText('https://hooks.slack.com/…Xq7v'), save],
  })

  await test.click()
  const received = section
    .locator('.mantine-Alert-root')
    .filter({ hasText: label('teams.settings.webhook.testSuccess', { status: '200' }) })
  await received.waitFor()
  await shot('webhook-test', { region: section, highlight: received })

  // The optional second hook, for the comments (NOTIF-23).
  const comments = main.getByRole('region', { name: label('teams.settings.commentWebhook.title') })
  const masked = comments.getByText('https://mattermost.example.com/…k3fd')
  await masked.waitFor()
  await shot('webhook-comments-form', {
    region: [
      comments.getByRole('heading', { name: label('teams.settings.commentWebhook.title') }),
      comments.getByRole('button', { name: label('teams.settings.webhook.test') }),
    ],
    highlight: masked,
  })
})
