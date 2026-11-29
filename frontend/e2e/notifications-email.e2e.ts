import type { RideDto, RideRequest } from '../src/api/dto'
import { apiPut, type AuthResponse } from './support/api'
import { addMember, newTeam, newUser } from './support/data'
import { wallTimeOf } from './support/dates'
import { expect, test, unique } from './support/fixtures'
import { subjectsTo } from './support/mailpit'
import {
  mailboxOf,
  setEmailPreference,
  waitForNotificationMail,
} from './support/notifications-email'
import { about, expectNoNotification, waitForNotification } from './support/notifications'
import { joinGroup, newRide, readRide, rideRequest } from './support/rides'

/**
 * The e-mail channel of the notifications (docs/LEDGER_*.md NOTIF-4): a cancelled ride writes to the
 * members registered to it, with the notification's subject and a link to the ride; a member who
 * switched the e-mail off for that type gets the in-app notification and no mail.
 *
 * The channel is off in production (docs/LEDGER_*.md NOTIF-2); the e2e stack turns it on with
 * PEDALONS_NOTIFICATIONS_EMAIL_ENABLED in .env.e2e. A cancellation is urgent, so it leaves at once
 * rather than in the daily digest.
 */

// An event waits for the dispatcher (15 s), its delivery for the next cycle.
test.describe.configure({ timeout: 150_000 })

/** What the ride editor sends when « Annuler la sortie » is confirmed. */
async function cancelRide(owner: AuthResponse, teamSlug: string, ride: RideDto) {
  await apiPut(owner, `/api/teams/${teamSlug}/rides/${ride.slug}`, {
    ...rideRequest(ride.name, {
      dateTime: wallTimeOf(ride.dateTime, ride.timezone),
      status: 'CANCELLED',
    }),
    groups: ride.groups.map((g) => ({ id: g.id, name: g.name, leaderId: g.leader?.id })),
  } satisfies RideRequest)
  expect((await readRide(owner, teamSlug, ride.slug)).status).toBe('CANCELLED')
}

/** What the ride editor sends when a group is deleted and the ride saved: every group but `name`. */
async function removeGroup(owner: AuthResponse, teamSlug: string, ride: RideDto, name: string) {
  await apiPut(owner, `/api/teams/${teamSlug}/rides/${ride.slug}`, {
    ...rideRequest(ride.name, { dateTime: wallTimeOf(ride.dateTime, ride.timezone) }),
    groups: ride.groups
      .filter((g) => g.name !== name)
      .map((g) => ({ id: g.id, name: g.name, leaderId: g.leader?.id })),
  } satisfies RideRequest)
  expect((await readRide(owner, teamSlug, ride.slug)).groups.map((g) => g.name)).not.toContain(name)
}

/** A team, its ride with one group, and the people in it: all registered but `bystander`. */
async function cancelledRideSetup() {
  const owner = await newUser(unique('Organisatrice'))
  const rider = await newUser(unique('Inscrite'))
  const silent = await newUser(unique('Sans courriel'))
  const bystander = await newUser(unique('Non inscrit'))
  const team = await newTeam(owner, unique('Courriels'))
  for (const member of [rider, silent, bystander]) await addMember(team.slug, member)
  const group = unique('Groupe du matin')
  const ride = await newRide(owner, team.slug, unique('Sortie courriel'), {
    groups: [{ name: group }],
  })
  await joinGroup(rider, team.slug, ride, group)
  await joinGroup(silent, team.slug, ride, group)
  // A second ride, whose group `silent` is in and will lose: the witness that a later delivery
  // cycle has run (see below).
  const witness = await newRide(owner, team.slug, unique('Sortie témoin'), {
    groups: [{ name: 'Groupe gardé' }, { name: 'Groupe retiré' }],
  })
  await joinGroup(silent, team.slug, witness, 'Groupe retiré')
  return { owner, rider, silent, bystander, team, ride, witness }
}

test('a cancelled ride e-mails the riders registered to it, with its subject and a link to the ride; with the e-mail off, only the inbox is told', async () => {
  const { owner, rider, silent, bystander, team, ride, witness } = await cancelledRideSetup()

  await test.step('one rider switches the e-mail off for cancellations', async () => {
    await setEmailPreference(silent, 'RIDE_CANCELLED', false)
  })
  const riderSeen = await mailboxOf(rider)

  await cancelRide(owner, team.slug, ride)

  await test.step('the registered rider receives the notification mail', async () => {
    const mail = await waitForNotificationMail(
      rider,
      riderSeen,
      new RegExp(`^Annulée, .+ : ${ride.name}$`)
    )
    expect(mail).toContain(`/teams/${team.slug}/rides/${ride.slug}`)
    expect(mail).toContain('/profile/notifications')
    expect(mail).toContain(rider.user.displayName)
  })

  await test.step('the rider who switched it off gets the inbox notification and no mail', async () => {
    await waitForNotification(silent, about('RIDE_CANCELLED', ride.slug), 'the in-app copy')
    // The absence of a mail is only a decision once the cancellation's deliveries have all gone
    // out. A group removed now is fanned out in a later cycle than the one that sent the rider's
    // mail, and its mail to the same person leaves after it: once it is in, a cancellation mail
    // would be too. It also shows the switch is per type — e-mail still reaches this person.
    const silentSeen = await mailboxOf(silent)
    await removeGroup(owner, team.slug, witness, 'Groupe retiré')
    const removed = await waitForNotificationMail(
      silent,
      silentSeen,
      new RegExp(`^Groupe retiré, .+ : ${witness.name}$`)
    )
    expect(removed).toContain(`/teams/${team.slug}/rides/${witness.slug}`)
    expect(
      (await subjectsTo(silent.user.email)).filter((subject) => subject.includes(ride.name))
    ).toEqual([])
  })

  await test.step('a member not registered to the ride is not written to', async () => {
    await expectNoNotification(bystander, about('RIDE_CANCELLED', ride.slug), 'the bystander')
    expect(
      (await subjectsTo(bystander.user.email)).filter((subject) => subject.includes(ride.name))
    ).toEqual([])
  })
})
