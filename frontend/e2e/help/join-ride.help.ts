import type { RideDto } from '../../src/api/dto'
import { apiGet, apiPost, type AuthResponse } from '../support/api'
import { ridePath } from '../support/rides'
import { hydrated } from '../support/ui'
import { test } from './capture'

/** The captures of « Participer à une sortie » (content/join-ride.*.md). */
test('join-ride', async ({ page, club, label, signInAs, shot }) => {
  const viewer = await signInAs('viewer')
  const ride = await leaveEveryGroup(viewer, club.team, club.ride)
  const [fast, intermediate] = club.groups.map(
    (id) => ride.groups.find((group) => group.id === id)!.name
  )

  // Once registered, the ride's header names the group too: only the « Groupes » list counts.
  const card = (group: string) =>
    page
      .getByTestId('ride-groups')
      .locator('.mantine-Paper-root')
      .filter({ has: page.getByText(group, { exact: true }) })

  // `?vue=tous`: the cards of the groups, whoever the reader is registered with (WEB-310).
  await page.goto(`${ridePath(club.team, club.ride)}?vue=tous`)
  const join = card(intermediate).getByRole('button', {
    name: label('rides.detail.groups.join'),
    exact: true,
  })
  await hydrated(join)
  await shot('join-ride-groups', {
    region: [card(fast), card(intermediate)],
    highlight: join,
  })

  await join.click()
  await card(intermediate).getByText(label('rides.detail.groups.joined'), { exact: true }).waitFor()
  await shot('join-ride-joined', {
    region: [card(fast), card(intermediate)],
    highlight: [
      card(fast).getByRole('button', {
        name: label('rides.detail.groups.switchTo', { group: fast }),
      }),
      card(intermediate).getByText(label('rides.detail.groups.leaveGroup')),
    ],
  })
})

async function leaveEveryGroup(who: AuthResponse, team: string, slug: string) {
  const path = `/api/teams/${team}/rides/${slug}`
  const ride = await apiGet<RideDto>(who, path)
  for (const group of ride.groups.filter((g) => g.registered)) {
    await apiPost(who, `${path}/groups/${group.id}/leave`)
  }
  return ride
}
