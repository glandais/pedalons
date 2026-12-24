import type { Page } from '@playwright/test'
import type {
  ModerationDecisionRequest,
  NotificationDto,
  RideDto,
  RideRequest,
} from '../src/api/dto'
import { apiPost, apiPut } from './support/api'
import { addMember, newTeam, newUser, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { inviteByApi } from './support/invitations'
import { queueCard, report, teamQueuePath } from './support/moderation'
import {
  about,
  expectNoNotification,
  isMuted,
  listNotifications,
  unreadCount,
  waitForNotification,
} from './support/notifications'
import { commentOnPost, newPost } from './support/posts'
import { joinGroup, newRide, openRide, readRide, rideRequest, ridePath } from './support/rides'
import { hydrated, toasts } from './support/ui'
import { wallTimeOf } from './support/dates'

/**
 * Notifications, end to end: a publication or a reply queues an event, the backend's dispatcher
 * fans it out (every 15 s), and the member finds it in the header bell (desktop) or through the
 * drawer (mobile, which has no bell), then on /notifications; muting a team in the profile silences
 * its announcements, never what is addressed to the member personally.
 *
 * Every test has an inbox of its own — a fresh member — since the dispatcher writes to whoever is
 * in the team, and counts are asserted exactly.
 */

// Each test waits on the dispatcher at least once, up to two cycles each time.
test.describe.configure({ timeout: 120_000 })

/** A team owned by a fresh author, with a fresh member in it: the one whose inbox is watched. */
async function teamWithMember(label: string) {
  const author = await newUser(unique('Autrice'))
  const member = await newUser(unique('Membre'))
  const team = await newTeam(author, unique(label))
  await addMember(team.slug, member)
  return { author, member, team }
}

/** Opens /notifications the way the layout offers it: the drawer on mobile, the URL otherwise. */
async function openInbox(page: Page, isMobile: boolean) {
  if (isMobile) {
    await page.goto('/')
    const burger = page.getByRole('banner').getByRole('button', { name: 'Ouvrir le menu' })
    await hydrated(burger)
    await burger.click()
    await page.getByRole('navigation').getByRole('link', { name: 'Notifications' }).click()
    await expect(page).toHaveURL(/\/notifications$/)
  } else {
    await page.goto('/notifications')
  }
  await expect(
    page.getByRole('main').getByRole('heading', { level: 1, name: 'Notifications' })
  ).toBeVisible()
}

test('a published post reaches a member in the team’s name, and opening it reads it', async ({
  page,
  context,
  isMobile,
}) => {
  const { author, member, team } = await teamWithMember('Annonces')
  const post = await newPost(author, team.slug, unique('Article annoncé'))

  const notification = await test.step('the dispatcher puts it in the member’s inbox', async () => {
    const found = await waitForNotification(
      member,
      about('POST_PUBLISHED', post.slug),
      'the POST_PUBLISHED notification'
    )
    // Regression of 0ab444d6: a publication speaks for the team, the API never names its author.
    expect(found.actorName, 'a publication is announced without its author').toBeUndefined()
    expect(found).toMatchObject({
      read: false,
      teamSlug: team.slug,
      teamName: team.name,
      subjectType: 'POST',
      subjectName: post.name,
    })
    expect(await unreadCount(member)).toBe(1)
    return found
  })

  await signIn(context, member)
  const main = page.getByRole('main')
  const entryText = `Nouvelle publication de ${team.name}`

  if (isMobile) {
    await test.step('mobile: the drawer leads to the inbox, where the entry is unread', async () => {
      await openInbox(page, true)
      const entry = main.getByRole('link').filter({ hasText: post.name })
      await expect(entry).toContainText(entryText)
      await expect(entry).not.toContainText(author.user.displayName)
      await expect(entry.getByLabel('Non lue', { exact: true })).toBeVisible()
      await hydrated(entry)
      await entry.click()
    })
  } else {
    await test.step('desktop: the bell counts it, and its dropdown words it for the team', async () => {
      await page.goto('/')
      const bell = page
        .getByRole('banner')
        .getByRole('button', { name: 'Notifications, 1 non lue', exact: true })
      await expect(bell).toBeVisible()
      await hydrated(bell)
      await bell.click()
      const entry = page.getByRole('menu').getByRole('link').filter({ hasText: post.name })
      await expect(entry).toContainText(entryText)
      await expect(entry).not.toContainText(author.user.displayName)
      await expect(entry.getByLabel('Non lue', { exact: true })).toBeVisible()
      await entry.click()
    })
  }

  await test.step('the entry opens the post, and reading it clears the count', async () => {
    await expect(page).toHaveURL(new RegExp(`/equipes/${team.slug}/articles/${post.slug}$`))
    await expect(main.getByRole('heading', { level: 1, name: post.name })).toBeVisible()
    await expect.poll(() => unreadCount(member)).toBe(0)
    if (!isMobile)
      await expect(
        page.getByRole('banner').getByRole('button', { name: 'Notifications', exact: true })
      ).toBeVisible()
    const [stored] = (await listNotifications(member)).items.filter((n) => n.id === notification.id)
    expect(stored.read).toBe(true)
  })

  await test.step('back in the inbox, the entry has lost its unread dot', async () => {
    await openInbox(page, isMobile)
    const entry = main.getByRole('link').filter({ hasText: post.name })
    await expect(entry).toContainText(entryText)
    await expect(entry.getByLabel('Non lue', { exact: true })).toHaveCount(0)
    await expect(main.getByRole('button', { name: 'Tout marquer lu' })).toHaveCount(0)
  })
})

test('the inbox filters unread entries from its URL, and "mark all read" empties the filter', async ({
  page,
  context,
  isMobile,
}) => {
  const { author, member, team } = await teamWithMember('Boîte de réception')
  await signIn(context, member)
  const main = page.getByRole('main')
  // « Toutes / Non lues », a segmented control (RL6): its radios are visually hidden inputs, a
  // person clicks the segment's label.
  const unreadOnly = main.getByRole('radio', { name: 'Non lues' })
  const unreadSegment = main
    .getByRole('radiogroup', { name: 'État de lecture' })
    .locator('label')
    .filter({ hasText: /^Non lues$/ })
  const markAllRead = main.getByRole('button', { name: 'Tout marquer lu' })
  const entries = main.getByRole('link').filter({ hasText: `Nouvelle publication de ${team.name}` })

  await test.step('an empty inbox says so, without the filtered wording', async () => {
    await openInbox(page, isMobile)
    await expect(main.getByText('Aucune notification', { exact: true })).toBeVisible()
    await expect(
      main.getByText('Les sorties, voyages et publications de vos équipes apparaîtront ici.')
    ).toBeVisible()
    await expect(markAllRead).toHaveCount(0)
  })

  const first = await newPost(author, team.slug, unique('Premier article'))
  const second = await newPost(author, team.slug, unique('Second article'))
  await test.step('two announcements arrive; the first is read elsewhere', async () => {
    const read = await waitForNotification(member, about('POST_PUBLISHED', first.slug))
    await waitForNotification(member, about('POST_PUBLISHED', second.slug))
    await apiPost(member, `/api/notifications/${read.id}/read`)
    expect(await unreadCount(member)).toBe(1)
  })

  await test.step('unfiltered, both entries are listed', async () => {
    await page.reload()
    await expect(main.getByText('2 notifications', { exact: true })).toBeVisible()
    await expect(entries).toHaveCount(2)
    await expect(unreadOnly).not.toBeChecked()
  })

  await test.step('"unread only" lands in the URL and survives a reload', async () => {
    await hydrated(unreadOnly)
    // A click, not check(): the control follows the URL, which the router updates after the
    // click returns — check() would read the state back too early.
    await unreadSegment.click()
    await expect(unreadOnly).toBeChecked()
    await expect(page).toHaveURL(/[?&]unread=true(&|$)/)
    await expect(entries).toHaveCount(1)
    await expect(entries.filter({ hasText: second.name })).toHaveCount(1)
    await expect(main.getByText('1 notification', { exact: true })).toBeVisible()

    await page.reload()
    await expect(unreadOnly).toBeChecked()
    await expect(entries).toHaveCount(1)
    await expect(entries.filter({ hasText: second.name })).toHaveCount(1)
  })

  await test.step('"mark all read" empties the filtered list, which says why', async () => {
    await hydrated(markAllRead)
    await markAllRead.click()
    await expect(
      main.getByRole('heading', { name: 'Aucune notification pour ces filtres' })
    ).toBeVisible()
    await expect(main.getByText('Rien ne correspond à : Non lues.')).toBeVisible()
    await expect(entries).toHaveCount(0)
    await expect(markAllRead).toHaveCount(0)
    expect(await unreadCount(member)).toBe(0)
  })

  await test.step('the empty state lifts the filter, and everything is back, read', async () => {
    await main.getByRole('button', { name: 'Effacer les filtres' }).click()
    await expect(page).not.toHaveURL(/unread=/)
    await expect(unreadOnly).not.toBeChecked()
    await expect(entries).toHaveCount(2)
    await expect(main.getByLabel('Non lue', { exact: true })).toHaveCount(0)
  })
})

test('muting a team in the profile silences its announcements, but not a reply', async ({
  page,
  context,
}) => {
  const author = await newUser(unique('Autrice'))
  const otherAuthor = await newUser(unique('Auteur'))
  const member = await newUser(unique('Membre'))
  const muted = await newTeam(author, unique('Équipe en sourdine'))
  const heard = await newTeam(otherAuthor, unique('Équipe écoutée'))
  await addMember(muted.slug, member)
  await addMember(heard.slug, member)

  // The thread the reply will land in, in the team about to be muted — announced before the mute,
  // and waited for, so that the mute cannot race its dispatch.
  const thread = await newPost(author, muted.slug, unique('Article commenté'))
  await waitForNotification(member, about('POST_PUBLISHED', thread.slug))
  const comment = await commentOnPost(member, muted.slug, thread.slug, 'Je serai là dimanche.')

  await test.step('the member mutes the team from the profile', async () => {
    await signIn(context, member)
    await page.goto('/profil/notifications')
    const main = page.getByRole('main')
    await expect(main.getByRole('heading', { name: 'Annonces des équipes' })).toBeVisible()
    const mutedSwitch = main.getByRole('switch', { name: `Recevoir les annonces de ${muted.name}` })
    const heardSwitch = main.getByRole('switch', { name: `Recevoir les annonces de ${heard.name}` })
    await expect(mutedSwitch).toBeChecked()
    await expect(heardSwitch).toBeChecked()
    await hydrated(mutedSwitch)
    // A click, not uncheck(): the switch shows the saved preference, which only flips once the
    // PUT has answered and the preferences are read again.
    await mutedSwitch.click()
    await expect(mutedSwitch).not.toBeChecked()
    await expect.poll(() => isMuted(member, muted.slug)).toBe(true)
    expect(await isMuted(member, heard.slug)).toBe(false)

    await page.reload()
    await expect(mutedSwitch).not.toBeChecked()
    await expect(heardSwitch).toBeChecked()
  })

  // Queued in this order, and the dispatcher takes events oldest first: once the last one is in,
  // the muted announcement has been processed — its absence is then a decision, not a delay.
  const silenced = await newPost(author, muted.slug, unique('Article tu'))
  const reply = await commentOnPost(
    author,
    muted.slug,
    thread.slug,
    'Parfait, à dimanche !',
    comment.id
  )
  const announced = await newPost(otherAuthor, heard.slug, unique('Article entendu'))

  await test.step('the other team’s announcement and the reply arrive; the muted one does not', async () => {
    const replied = await waitForNotification(
      member,
      about('COMMENT_REPLY', thread.slug),
      'the COMMENT_REPLY notification'
    )
    await waitForNotification(member, about('POST_PUBLISHED', announced.slug))
    // A reply is personal: it names who replied, and quotes them.
    expect(replied).toMatchObject({
      actorName: author.user.displayName,
      teamSlug: muted.slug,
      excerpt: reply.content,
    })
    const inbox = (await listNotifications(member)).items
    expect(inbox.filter(about('POST_PUBLISHED', silenced.slug)), 'muted announcement').toEqual([])
  })

  await test.step('the inbox shows the reply and the heard team’s post only', async () => {
    await page.goto('/notifications')
    const main = page.getByRole('main')
    await expect(
      main
        .getByRole('link')
        .filter({ hasText: `${author.user.displayName} a répondu à votre commentaire` })
    ).toContainText(thread.name)
    await expect(main.getByRole('link').filter({ hasText: announced.name })).toContainText(
      `Nouvelle publication de ${heard.name}`
    )
    await expect(main.getByRole('link').filter({ hasText: silenced.name })).toHaveCount(0)
  })
})

/**
 * A dated notification lapses at its rendezvous (docs/LEDGER_*.md NOTIF-15, NOTIF-17): once the
 * ride it announces has started, it is no longer counted in the bell nor listed under « Non lues »,
 * and the inbox shows it read and toned down — though nobody opened it.
 *
 * The backend offers no way to backdate a notification, and announces no ride already past
 * (`NotificationRecipientResolver.live`): the ride starts a little after now, the announcement is
 * waited for while it is still due, then the departure itself. Hence this test's longer budget.
 */
test('a ride announcement stops being unread once the ride has started, opened or not', async ({
  page,
  context,
  isMobile,
}) => {
  test.setTimeout(240_000)
  // Long enough for the dispatcher to announce it (DISPATCH_TIMEOUT_MS at worst) and for the
  // first look at the inbox, short enough to wait for.
  const leadMs = 100_000
  const { author, member, team } = await teamWithMember('Échéance')
  const ride = await newRide(author, team.slug, unique('Sortie imminente'), {
    dateTime: wallTimeOf(Date.now() + leadMs),
  })
  const departure = new Date(ride.dateTime).getTime()
  const main = page.getByRole('main')
  const entry = main.getByRole('link').filter({ hasText: ride.name })

  await test.step('before the departure, the announcement is unread and counted', async () => {
    const found = await waitForNotification(
      member,
      about('RIDE_PUBLISHED', ride.slug),
      'the RIDE_PUBLISHED notification'
    )
    expect(found).toMatchObject({ read: false, expired: false, subjectName: ride.name })
    expect(await unreadCount(member)).toBe(1)

    await signIn(context, member)
    await openInbox(page, isMobile)
    await expect(entry.getByLabel('Non lue', { exact: true })).toBeVisible()
    await expect(entry).not.toHaveAttribute('data-expired')
    expect(Date.now(), 'the first look must happen before the departure').toBeLessThan(departure)
  })

  await test.step('past the departure, the server no longer counts it', async () => {
    await expect
      .poll(() => unreadCount(member), {
        message: 'the unread count drops once the ride has started',
        timeout: Math.max(departure - Date.now(), 0) + 30_000,
        intervals: [5_000],
      })
      .toBe(0)
    const [stored] = (await listNotifications(member)).items.filter(
      about('RIDE_PUBLISHED', ride.slug)
    )
    // Expired is not opened: `read` says it no longer counts, nothing marked it read.
    expect(stored).toMatchObject({ read: true, expired: true })
    expect(
      (await listNotifications(member, true)).items.filter(about('RIDE_PUBLISHED', ride.slug))
    ).toEqual([])
  })

  await test.step('the inbox shows it read and toned down, with its text unchanged', async () => {
    await openInbox(page, isMobile)
    await expect(entry).toBeVisible()
    await expect(entry).toHaveAttribute('data-expired', 'true')
    await expect(entry.getByLabel('Non lue', { exact: true })).toHaveCount(0)
    await expect(main.getByRole('button', { name: 'Tout marquer lu' })).toHaveCount(0)
    if (!isMobile)
      await expect(
        page.getByRole('banner').getByRole('button', { name: 'Notifications', exact: true })
      ).toBeVisible()
  })

  await test.step('« Non lues » does not list it', async () => {
    await page.goto('/notifications?unread=true')
    await expect(
      main.getByRole('heading', { name: 'Aucune notification pour ces filtres' })
    ).toBeVisible()
    await expect(entry).toHaveCount(0)
  })
})

/** docs/LEDGER_*.md NOTIF-18: what was asked is settled, whoever settled it and wherever. */
test('an accepted invitation and a decided report stop being unread, though never opened', async ({
  page,
  context,
}) => {
  const owner = await newUser(unique('Capitaine'))
  const moderator = await newUser(unique('Modératrice'))
  const author = await newUser(unique('Autrice'))
  const member = await newUser(unique('Membre'))
  const invitee = await newUser(unique('Invitée'))
  const team = await newTeam(owner, unique('Équipe réglée'))
  // An administrator: the report of an organizer's content is told to the other admins only.
  await addMember(team.slug, moderator, 'ADMIN')
  await addMember(team.slug, author, 'ORGANIZER')
  await addMember(team.slug, member)

  await test.step('accepting from the team list settles the invitation', async () => {
    await inviteByApi(owner, team.slug, invitee.user.email)
    await waitForNotification(
      invitee,
      about('TEAM_INVITATION', team.slug),
      'the TEAM_INVITATION notification'
    )
    expect(await unreadCount(invitee)).toBe(1)

    await signIn(context, invitee)
    await page.goto('/equipes')
    const accept = page
      .getByRole('alert')
      .filter({ hasText: 'Vous avez une invitation en attente' })
      .getByRole('button', { name: 'Accepter' })
    await hydrated(accept)
    await accept.click()
    await expect(toasts(page).filter({ hasText: `Vous avez rejoint ${team.name}.` })).toBeVisible()
    expect(await unreadCount(invitee)).toBe(0)
  })

  await test.step('a report one moderator decides is settled for the other', async () => {
    const reported = await newPost(author, team.slug, unique('Article signalé'))
    await report(member, team.slug, 'POST', reported.id, 'SPAM')
    await waitForNotification(
      moderator,
      about('CONTENT_REPORTED', team.slug),
      'the CONTENT_REPORTED notification'
    )
    const before = await listNotifications(moderator, true)
    expect(before.items.filter(about('CONTENT_REPORTED', team.slug))).toHaveLength(1)

    const decision: ModerationDecisionRequest = {
      targetType: 'POST',
      targetId: reported.id,
      action: 'DISMISS',
    }
    await apiPost(owner, `/api/teams/${team.slug}/reports/resolve`, decision)
    const after = await listNotifications(moderator, true)
    expect(after.items.filter(about('CONTENT_REPORTED', team.slug))).toEqual([])
  })
})

/**
 * Personal notifications: addressed to someone in particular, and worded by the client from the
 * type and the structured fields (NotificationItem.tsx:33-60), with a destination picked from the
 * subject's type (notificationDisplay.ts:78-97) — never from a text or a link the API would send.
 */
test.describe('personal notifications', () => {
  /** The inbox entry about `subjectName` — every test's subjects have unique names. */
  const inboxEntry = (page: Page, subjectName: string) =>
    page.getByRole('main').getByRole('link').filter({ hasText: subjectName })

  test('a cancelled ride reaches its registered riders only, and leads to the ride marked « Annulé »', async ({
    page,
    context,
    isMobile,
  }) => {
    const owner = await newUser(unique('Organisatrice'))
    const registered = await newUser(unique('Inscrite'))
    const bystander = await newUser(unique('Non inscrit'))
    const team = await newTeam(owner, unique('Sorties annulées'))
    await addMember(team.slug, registered)
    await addMember(team.slug, bystander)
    const group = unique('Groupe du matin')
    const ride = await newRide(owner, team.slug, unique('Sortie annulée'), {
      groups: [{ name: group }],
    })
    await joinGroup(registered, team.slug, ride, group)

    // What the ride editor sends when « Annuler la sortie » is confirmed: the ride, cancelled.
    await apiPut(owner, `/api/teams/${team.slug}/rides/${ride.slug}`, {
      ...rideRequest(ride.name, {
        dateTime: wallTimeOf(ride.dateTime, ride.timezone),
        status: 'CANCELLED',
      }),
      groups: ride.groups.map((g) => ({ id: g.id, name: g.name, leaderId: g.leader?.id })),
    } satisfies RideRequest)
    expect((await readRide(owner, team.slug, ride.slug)).status).toBe('CANCELLED')

    await test.step('the registered rider is told; the other member is not', async () => {
      const found = await waitForNotification(
        registered,
        about('RIDE_CANCELLED', ride.slug),
        'the RIDE_CANCELLED notification'
      )
      expect(found).toMatchObject({
        read: false,
        teamSlug: team.slug,
        subjectType: 'RIDE',
        subjectName: ride.name,
      })
      // Same event, same tick: the bystander's copy would be there by now.
      await expectNoNotification(
        bystander,
        about('RIDE_CANCELLED', ride.slug),
        'a member not registered hears nothing of the cancellation'
      )
    })

    await test.step('the entry says a ride is cancelled, and opens it marked « Annulé »', async () => {
      await signIn(context, registered)
      await openInbox(page, isMobile)
      const entry = inboxEntry(page, ride.name)
      await expect(entry).toContainText('Une sortie est annulée')
      await expect(entry.getByLabel('Non lue', { exact: true })).toBeVisible()
      await hydrated(entry)
      await entry.click()
      await expect(page).toHaveURL(new RegExp(`${ridePath(team.slug, ride.slug)}$`))
      const main = page.getByRole('main')
      await expect(main.getByRole('heading', { level: 1, name: ride.name })).toBeVisible()
      await expect(main.getByText('Annulé', { exact: true })).toBeVisible()
    })
  })

  // docs/LEDGER_*.md NOTIF-33. The message is fanned out by the request that sends it: no wait for
  // the dispatcher. `about('RIDE_UPDATED', …)` would also match an edit, hence `messageAbout`.
  const messageAbout = (rideSlug: string) => (n: NotificationDto) =>
    about('RIDE_UPDATED', rideSlug)(n) && n.changes.includes('MESSAGE')

  /** From the ride page, as an organizer: the management menu, then the dialog. */
  async function openMessageDialog(page: Page, teamSlug: string, ride: RideDto) {
    await openRide(page, teamSlug, ride)
    const menu = page.getByRole('button', { name: 'Options de gestion' })
    await hydrated(menu)
    await menu.click()
    await page.getByRole('menuitem', { name: 'Écrire aux personnes inscrites' }).click()
    return page.getByRole('dialog', { name: 'Écrire aux personnes inscrites' })
  }

  test('an organizer writes to the people registered in a ride, who alone receive it, and one reports it', async ({
    page,
    context,
    browser,
    isMobile,
  }) => {
    const owner = await newUser(unique('Modératrice'))
    const organizer = await newUser(unique('Organisatrice'))
    const first = await newUser(unique('Inscrite'))
    const second = await newUser(unique('Inscrit'))
    const bystander = await newUser(unique('Non inscrit'))
    const team = await newTeam(owner, unique('Messages'))
    await addMember(team.slug, organizer, 'ORGANIZER')
    for (const member of [first, second, bystander]) await addMember(team.slug, member)
    const ride = await newRide(organizer, team.slug, unique('Sortie à message'))
    await joinGroup(first, team.slug, ride, 'Groupe A')
    await joinGroup(second, team.slug, ride, 'Groupe A')
    const text = unique('Rendez-vous côté parking')

    await test.step('the organizer sends it from the ride page', async () => {
      await signIn(context, organizer)
      const dialog = await openMessageDialog(page, team.slug, ride)
      await dialog.getByRole('textbox', { name: 'Message' }).fill(text)
      await dialog.getByRole('button', { name: 'Envoyer' }).click()
      await expect(toasts(page).filter({ hasText: 'Message envoyé à 2 personnes' })).toBeVisible()
    })

    await test.step('both registered people have the text; the other member has nothing', async () => {
      for (const who of [first, second]) {
        const found = (await listNotifications(who)).items.filter(messageAbout(ride.slug))
        expect(found).toHaveLength(1)
        expect(found[0]).toMatchObject({ excerpt: text, actorName: organizer.user.displayName })
      }
      await expectNoNotification(bystander, messageAbout(ride.slug), 'a member not registered')
    })

    await test.step('a recipient reports it from the inbox', async () => {
      const reader = await browser.newContext()
      await signIn(reader, first)
      const readerPage = await reader.newPage()
      await openInbox(readerPage, isMobile)
      const main = readerPage.getByRole('main')
      await expect(main.getByText(text, { exact: true })).toBeVisible()
      const actions = main.getByRole('button', { name: "Plus d'actions" })
      await hydrated(actions)
      await actions.click()
      await readerPage.getByRole('menuitem', { name: 'Signaler' }).click()
      const dialog = readerPage.getByRole('dialog', { name: 'Signaler ce membre' })
      await dialog.getByRole('radio', { name: 'Harcèlement' }).check()
      await dialog.getByRole('button', { name: 'Envoyer' }).click()
      await expect(
        toasts(readerPage).filter({ hasText: 'Votre signalement a été transmis' })
      ).toBeVisible()
      await reader.close()
    })

    await test.step('the team’s queue shows the text on the card', async () => {
      const moderation = await browser.newContext()
      await signIn(moderation, owner)
      const queue = await moderation.newPage()
      await queue.goto(teamQueuePath(team.slug))
      await expect(queueCard(queue, organizer.user.displayName)).toContainText(text)
      await moderation.close()
    })
  })

  test('a message to one group reaches that group only', async ({ page, context }) => {
    const owner = await newUser(unique('Organisatrice'))
    const fast = await newUser(unique('Rapide'))
    const slow = await newUser(unique('Tranquille'))
    const team = await newTeam(owner, unique('Messages par groupe'))
    await addMember(team.slug, fast)
    await addMember(team.slug, slow)
    const ride = await newRide(owner, team.slug, unique('Sortie à deux groupes'), {
      groups: [{ name: 'Groupe A' }, { name: 'Groupe B' }],
    })
    await joinGroup(fast, team.slug, ride, 'Groupe A')
    await joinGroup(slow, team.slug, ride, 'Groupe B')
    const text = unique('Rythme abaissé')

    await signIn(context, owner)
    const dialog = await openMessageDialog(page, team.slug, ride)
    await dialog.getByRole('combobox', { name: 'Destinataires' }).click()
    await page.getByRole('option', { name: 'Groupe B (1)' }).click()
    await dialog.getByRole('textbox', { name: 'Message' }).fill(text)
    await dialog.getByRole('button', { name: 'Envoyer' }).click()
    await expect(toasts(page).filter({ hasText: 'Message envoyé à 1 personne' })).toBeVisible()

    const received = (await listNotifications(slow)).items.filter(messageAbout(ride.slug))
    expect(received).toMatchObject([{ excerpt: text }])
    await expectNoNotification(fast, messageAbout(ride.slug), 'the other group')
  })

  test('a rider joining a ride is announced to its creator and to the group’s leader, with the group’s name', async ({
    page,
    context,
    isMobile,
  }) => {
    const owner = await newUser(unique('Organisatrice'))
    const leader = await newUser(unique('Meneur'))
    const rider = await newUser(unique('Cycliste'))
    const team = await newTeam(owner, unique('Inscriptions'))
    await addMember(team.slug, leader)
    await addMember(team.slug, rider)
    const group = unique('Groupe rapide')
    const ride = await newRide(owner, team.slug, unique('Sortie rejointe'), {
      groups: [{ name: group, leaderId: leader.user.id }],
    })
    await joinGroup(rider, team.slug, ride, group)

    await test.step('the creator and the leader are told who joined which group', async () => {
      for (const organiser of [owner, leader]) {
        const found = await waitForNotification(
          organiser,
          about('RIDE_JOINED', ride.slug),
          'the RIDE_JOINED notification'
        )
        // A personal notification names who did it; the group travels as the excerpt.
        expect(found).toMatchObject({
          actorName: rider.user.displayName,
          subjectType: 'RIDE',
          subjectName: ride.name,
          excerpt: group,
        })
      }
      await expectNoNotification(
        rider,
        about('RIDE_JOINED', ride.slug),
        'nobody is told of what they did themselves'
      )
    })

    await test.step('the creator’s entry names the rider and the group, and opens the ride', async () => {
      await signIn(context, owner)
      await openInbox(page, isMobile)
      const entry = inboxEntry(page, ride.name)
      await expect(entry).toContainText(`${rider.user.displayName} a rejoint votre sortie`)
      await expect(entry).toContainText(`Groupe : ${group}`)
      await hydrated(entry)
      await entry.click()
      await expect(page).toHaveURL(new RegExp(`${ridePath(team.slug, ride.slug)}$`))
      await expect(
        page.getByRole('main').getByRole('heading', { level: 1, name: ride.name })
      ).toBeVisible()
    })
  })

  test('an invitation reaches the invited account, and leads to the team list whose banner accepts it', async ({
    page,
    context,
    isMobile,
  }) => {
    const owner = await newUser(unique('Capitaine'))
    const invitee = await newUser(unique('Invitée'))
    const team = await newTeam(owner, unique('Équipe invitante'))
    await inviteByApi(owner, team.slug, invitee.user.email)

    await test.step('the invitee is told who invites them, and where', async () => {
      const found = await waitForNotification(
        invitee,
        about('TEAM_INVITATION', team.slug),
        'the TEAM_INVITATION notification'
      )
      expect(found).toMatchObject({
        actorName: owner.user.displayName,
        teamSlug: team.slug,
        teamName: team.name,
        subjectType: 'TEAM',
        subjectName: team.name,
      })
    })

    await test.step('the entry opens the team list, not the team the invitee cannot see yet', async () => {
      await signIn(context, invitee)
      await openInbox(page, isMobile)
      const entry = inboxEntry(page, `vous invite à rejoindre ${team.name}`)
      await expect(entry).toContainText(
        `${owner.user.displayName} vous invite à rejoindre ${team.name}`
      )
      await hydrated(entry)
      await entry.click()
      await expect(page).toHaveURL(/\/equipes$/)
    })

    await test.step('the banner there accepts the invitation', async () => {
      const banner = page
        .getByRole('alert')
        .filter({ hasText: 'Vous avez une invitation en attente' })
      await expect(
        banner.getByText(`${owner.user.displayName} vous invite à rejoindre ${team.name}.`, {
          exact: true,
        })
      ).toBeVisible()
      const accept = banner.getByRole('button', { name: 'Accepter' })
      await hydrated(accept)
      await accept.click()
      await expect(
        toasts(page).filter({ hasText: `Vous avez rejoint ${team.name}.` })
      ).toBeVisible()
      await expect(banner).toBeHidden()
    })
  })

  test('a report reaches the team’s moderator without naming the reporter, and leads to its queue', async ({
    page,
    context,
    isMobile,
  }) => {
    const moderator = await newUser(unique('Modératrice'))
    const author = await newUser(unique('Autrice signalée'))
    const reporter = await newUser(unique('Signaleuse'))
    const team = await newTeam(moderator, unique('Équipe modérée'))
    await addMember(team.slug, author, 'ORGANIZER')
    await addMember(team.slug, reporter)
    const reported = await newPost(author, team.slug, unique('Article signalé'))
    await report(reporter, team.slug, 'POST', reported.id, 'SPAM', 'Publicité déguisée.')

    await test.step('the moderator is told, anonymously; neither the reporter nor the author is', async () => {
      const found = await waitForNotification(
        moderator,
        about('CONTENT_REPORTED', team.slug),
        'the CONTENT_REPORTED notification'
      )
      expect(found).toMatchObject({ subjectType: 'REPORT', teamSlug: team.slug })
      // No actor (the reporter is anonymous to the team) and no excerpt (a push reaches the lock
      // screen): NotificationRecipientResolver#resolveReport.
      expect(found.actorName, 'the reporter is not named').toBeUndefined()
      expect(found.excerpt, 'the reported content is not quoted').toBeUndefined()
      await expectNoNotification(reporter, about('CONTENT_REPORTED', team.slug), 'the reporter')
      await expectNoNotification(
        author,
        about('CONTENT_REPORTED', team.slug),
        'the reported author, though an organiser of the team'
      )
    })

    await test.step('the entry names the team only, and opens its moderation queue', async () => {
      await signIn(context, moderator)
      await openInbox(page, isMobile)
      const entry = inboxEntry(page, `Nouveau signalement dans ${team.name}`)
      await expect(entry).toBeVisible()
      await expect(entry).not.toContainText(reporter.user.displayName)
      await hydrated(entry)
      await entry.click()
      await expect(page).toHaveURL(new RegExp(`${teamQueuePath(team.slug)}$`))
      await expect(queueCard(page, reported.name)).toBeVisible()
    })
  })
})

test('mobile: the burger wears a dot while something is unread, and the drawer’s link counts it', async ({
  page,
  context,
  isMobile,
}) => {
  test.skip(!isMobile, 'on desktop the bell carries the count (first test of this file)')
  // Regression (9ba0a402): below `sm` the bell is hidden, and nothing said a notification waited.
  const { author, member, team } = await teamWithMember('Pastille')
  const first = await newPost(author, team.slug, unique('Premier article'))
  const second = await newPost(author, team.slug, unique('Second article'))
  const read = await waitForNotification(member, about('POST_PUBLISHED', first.slug))
  await waitForNotification(member, about('POST_PUBLISHED', second.slug))

  const banner = page.getByRole('banner')
  // Layout.tsx wraps the burger in a Mantine Indicator: its dot is decoration, with no name.
  const dot = banner
    .locator('.mantine-Indicator-root')
    .filter({ has: page.locator('.mantine-Burger-root') })
    .locator('.mantine-Indicator-indicator')
  const drawer = page.getByRole('navigation')
  const openDrawer = async () => {
    const burger = banner.getByRole('button', { name: 'Ouvrir le menu' })
    await hydrated(burger)
    await burger.click()
    await expect(drawer.getByRole('link', { name: /^Notifications/ })).toBeVisible()
  }
  await signIn(context, member)

  await test.step('two unread: a dot on the burger, « 2 » on the drawer’s link', async () => {
    await page.goto('/')
    await expect(dot).toBeVisible()
    await openDrawer()
    await expect(drawer.getByLabel('Notifications, 2 non lues', { exact: true })).toHaveText('2')
    // The drawer shows the count itself: the dot steps aside while it is open.
    await expect(dot).toHaveCount(0)
  })

  await test.step('one read elsewhere: the link says « 1 non lue »', async () => {
    await apiPost(member, `/api/notifications/${read.id}/read`)
    await page.reload()
    await expect(dot).toBeVisible()
    await openDrawer()
    await expect(drawer.getByLabel('Notifications, 1 non lue', { exact: true })).toHaveText('1')
  })

  await test.step('everything read: no dot, no count', async () => {
    await drawer.getByRole('link', { name: /^Notifications/ }).click()
    await expect(page).toHaveURL(/\/notifications$/)
    const markAllRead = page.getByRole('main').getByRole('button', { name: 'Tout marquer lu' })
    await hydrated(markAllRead)
    await markAllRead.click()
    await expect(markAllRead).toHaveCount(0)
    await expect(dot).toHaveCount(0)
    await openDrawer()
    await expect(drawer.getByLabel(/^Notifications, \d+ non lues?$/)).toHaveCount(0)
  })
})
