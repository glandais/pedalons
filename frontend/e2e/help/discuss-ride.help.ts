import type { AdminTeamAttributesRequest, TeamDetailDto } from '../../src/api/dto'
import { apiGet, apiPatch } from '../support/api'
import { roleSession } from '../support/data'
import { ridePath } from '../support/rides'
import { hydrated } from '../support/ui'
import { test } from './capture'

/**
 * The capture of « Discuter d'une sortie » (content/discuss-ride.*.md, docs/LEDGER_*.md MSG-2):
 * messaging is turned on for the demo club, whose ride's comments become its discussion, then off
 * again — the other pages show the comments.
 */
test('discuss-ride', async ({ page, club, label, signInAs, shot }) => {
  const viewer = await signInAs('viewer')
  const { id } = await apiGet<TeamDetailDto>(viewer, `/api/teams/${club.team}`)
  const setMessaging = async (messagingEnabled: boolean) =>
    apiPatch(await roleSession('admin'), `/api/admin/teams/${id}/attributes`, {
      messagingEnabled,
    } satisfies AdminTeamAttributesRequest)

  await setMessaging(true)
  try {
    await page.goto(`${ridePath(club.team, club.ride)}?vue=tous`)
    const discussion = page.getByTestId('ride-discussion')
    const field = discussion.getByRole('textbox', { name: label('messages.form.toRide') })
    await hydrated(field)
    await discussion.getByTestId('message').first().waitFor()
    await shot('discuss-ride-team', {
      region: discussion,
      highlight: field,
    })
  } finally {
    await setMessaging(false)
  }
})
