import { demo, test } from './capture'
import { demoReports } from './content'

/** The captures of « Traiter un signalement » (content/handle-report.*.md). */
test('handle-report', async ({ page, club, language, label, signInAs, shot, openInTeam }) => {
  await demoReports(club.team, club.routes.bauges, language, demo().accounts)
  await signInAs('julien')
  await openInTeam('/admin/signalements')
  const main = page.getByRole('main')
  const hidden = main.getByText(label('moderation.queue.hidden'), { exact: true })
  const cards = main
    .locator('.mantine-Paper-root, .mantine-Card-root')
    .filter({ has: page.getByRole('button', { name: label('moderation.queue.actions.dismiss') }) })
  const reported = cards.filter({ hasNot: page.getByText(label('moderation.queue.hidden')) })
  const masked = cards.filter({ has: page.getByText(label('moderation.queue.hidden')) })
  await hidden.waitFor()

  await shot('handle-report-queue', {
    region: [
      main.getByRole('heading', { name: label('teams.admin.tabs.reports'), level: 2 }),
      reported,
    ],
    highlight: [
      reported.getByRole('button', { name: label('moderation.queue.actions.remove') }),
      reported.getByRole('button', { name: label('moderation.queue.actions.dismiss') }),
    ],
  })
  // The whole badge, its eye included: the text alone would cut it.
  const badge = hidden.locator('xpath=ancestor::*[contains(@class, "mantine-Badge-root")][1]')
  await shot('handle-report-hidden', { region: masked, highlight: badge })
})
