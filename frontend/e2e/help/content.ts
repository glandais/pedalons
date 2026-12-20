import { readFileSync } from 'node:fs'
import type {
  AdListResponse,
  AssetDto,
  CommentDto,
  CommentListResponse,
  PlaceListResponse,
  PostDto,
  PostRequest,
  RouteDetailDto,
  RideTemplateDto,
  RideTemplateListResponse,
  RideTemplateRequest,
  TagWithUsageDto,
  TeamPageRequest,
  TeamPageSummaryDto,
} from '../../src/api/dto'
import {
  ApiError,
  apiGet,
  apiGetOrNull,
  apiPost,
  expectOk,
  loginWithPassword,
  register,
  withApi,
  type AuthResponse,
} from '../support/api'
import { recordRoute } from './tracks'

/**
 * What a few scenarios need on the demo club and the seed does not make (it serves the store's
 * pictures too): found by name, made only when missing, so that a run leaves it for the next one
 * and its dates and texts never move. Each takes the language being captured.
 */

type Language = 'fr' | 'en'

export const media = (markdown: string) => ({
  markdown,
  assets: { images: [], attachments: [] },
})

/** The seed's ad of a bike for sale, by another member than the administrator. */
export async function seedAd(julien: AuthResponse, team: string, language: Language) {
  const name = language === 'fr' ? 'Vélo route carbone, taille M' : 'Carbon road bike, size M'
  const { ads } = await apiGet<AdListResponse>(julien, `/api/teams/${team}/classifieds`, {
    size: 100,
  })
  const ad = ads.find((found) => found.name === name)
  if (!ad) throw new Error(`no ad « ${name} »: node scripts/help-captures.mjs seed`)
  return ad
}

/** Uploads a file of `files/` to the team, as the editor does. */
async function upload(
  assetType: 'IMAGE' | 'ATTACHMENT',
  who: AuthResponse,
  team: string,
  file: string,
  mimeType: string,
  name = file
) {
  const buffer = readFileSync(new URL(`./files/${file}`, import.meta.url))
  return withApi(who, async (api) =>
    expectOk<AssetDto>(
      await api.post(`/api/teams/${team}/assets?assetType=${assetType}`, {
        multipart: { file: { name, mimeType, buffer } },
      })
    )
  )
}

/**
 * A draft post with a picture in its text and a file attached: a draft, so that no member is told
 * of it and no other page's picture (the inbox, the feed) changes.
 */
export async function demoPost(julien: AuthResponse, team: string, language: Language) {
  const fr = language === 'fr'
  const slug = fr ? 'commande-groupee-de-maillots' : 'club-jersey-group-order'
  const found = await apiGetOrNull<PostDto>(julien, `/api/teams/${team}/posts/${slug}`)
  if (found) return found
  const jersey = await upload('IMAGE', julien, team, 'jersey.jpg', 'image/jpeg')
  const sizes = await upload(
    'ATTACHMENT',
    julien,
    team,
    'sizes.pdf',
    'application/pdf',
    fr ? 'guide-des-tailles.pdf' : 'size-chart.pdf'
  )
  const post: PostRequest = {
    name: fr ? 'Commande groupée de maillots' : 'Club jersey group order',
    dateTime: '2027-06-01T09:00:00',
    status: 'DRAFT',
    visibility: 'TEAM',
    media: {
      markdown: fr
        ? `Le nouveau maillot du club est prêt : bleu, bande blanche, coupe ajustée.\n\n::asset{id="${jersey.id}" size="medium" alt="Le maillot du club"}\n\nCommandes jusqu'au 20 juin, le guide des tailles est en pièce jointe.`
        : `The club's new jersey is ready: blue, a white band, a race fit.\n\n::asset{id="${jersey.id}" size="medium" alt="The club jersey"}\n\nOrders until 20 June, the size chart is attached.`,
      assets: { images: [jersey], attachments: [sizes] },
    },
  }
  return apiPost<PostDto>(julien, `/api/teams/${team}/posts`, post)
}

/**
 * The Saturday template, numbered: the base of the next ride (« Sortie du samedi n° 24 »), its
 * three groups as the seed's Saturday rides have them, from Le Pâquier.
 */
export async function demoTemplate(julien: AuthResponse, team: string, language: Language) {
  const fr = language === 'fr'
  const name = fr ? 'Sortie du samedi' : 'Saturday ride'
  const base = `/api/teams/${team}`
  const { templates } = await apiGet<RideTemplateListResponse>(julien, `${base}/ride-templates`, {
    size: 100,
  })
  const found = templates.find((template) => template.name === name)
  if (found) return found
  const { places } = await apiGet<PlaceListResponse>(julien, `${base}/places`, { size: 100 })
  const paquier = places.find(({ name }) => name.startsWith('Le Pâquier'))!.id
  const tags = await apiGet<TagWithUsageDto[]>(julien, `${base}/tags`)
  const mountain = tags.find(
    ({ type, label }) => type === 'RIDE' && label === (fr ? 'Montagne' : 'Mountain')
  )
  const template: RideTemplateRequest = {
    name,
    markdown: fr
      ? "Rendez-vous au Pâquier, départ à l'heure. Regroupement au sommet."
      : 'Meet at Le Pâquier, we leave on time. Regroup at the top.',
    visibility: 'TEAM',
    status: 'PUBLISHED',
    nextNumber: 24,
    startPlaceId: paquier,
    endPlaceId: paquier,
    tagIds: mountain ? [mountain.id] : [],
    groups: [
      {
        name: fr ? 'Groupe rapide' : 'Fast group',
        time: '08:30:00',
        averageSpeed: 31,
        maxParticipants: 12,
        practice: 'ROAD',
      },
      {
        name: fr ? 'Groupe intermédiaire' : 'Intermediate group',
        time: '08:45:00',
        averageSpeed: 27,
        maxParticipants: 12,
        practice: 'ROAD',
      },
      {
        name: fr ? 'Groupe découverte' : 'Discovery group',
        time: '08:45:00',
        averageSpeed: 23,
        maxParticipants: 12,
        practice: 'ROAD',
      },
    ],
  }
  return apiPost<RideTemplateDto>(julien, `${base}/ride-templates`, template)
}

/**
 * The team's own pages: the club's charter, public, and its board's notes, for members. Two, not
 * three: the plan's third would take « Créer une page » off the list.
 */
export async function demoPages(julien: AuthResponse, team: string, language: Language) {
  const fr = language === 'fr'
  const base = `/api/teams/${team}/pages`
  const pages: TeamPageRequest[] = [
    {
      title: fr ? 'Charte du club' : 'Club charter',
      visibility: 'PUBLIC',
      media: media(
        fr
          ? 'Casque obligatoire, on attend au sommet, personne ne reste seul.'
          : 'Helmets on, we wait at the top, nobody rides home alone.'
      ),
    },
    {
      title: fr ? 'Compte rendu du bureau' : "Board's minutes",
      visibility: 'TEAM',
      media: media(fr ? 'Assemblée générale le 4 décembre.' : 'Annual meeting on 4 December.'),
    },
  ]
  const existing = await apiGet<TeamPageSummaryDto[]>(julien, base)
  for (const page of pages) {
    if (!existing.some(({ title, deleted }) => title === page.title && !deleted)) {
      await apiPost(julien, base, page)
    }
  }
}

/**
 * Two comments on the Bauges loop for the reports queue, out of the way of the ride's own thread
 * that other pages show: an ad slipped in, reported once, and a jibe three members reported,
 * which hides it. A run finds them as the last left them; nothing is resolved.
 */
export async function demoReports(
  team: string,
  route: string,
  language: Language,
  accounts: Record<string, { email: string; password: string }>
) {
  const fr = language === 'fr'
  const as = (key: string) => loginWithPassword(accounts[key].email, accounts[key].password)
  const path = `/api/teams/${team}/routes/${route}/comments`
  const comments = [
    {
      author: 'marc',
      content: fr
        ? 'Vends cuissard neuf taille M, 40 €, écrivez-moi en privé !'
        : 'Selling brand new bib shorts, size M, £35, message me!',
      reason: 'SPAM' as const,
      by: ['lea'],
    },
    {
      author: 'nicolas',
      content: fr
        ? 'Encore une boucle pour escargots, sans moi.'
        : 'Another loop for snails, count me out.',
      reason: 'HARASSMENT' as const,
      by: ['lea', 'thomas', 'claire'],
    },
  ]
  const { items } = await apiGet<CommentListResponse>(await as('julien'), path, { size: 100 })
  for (const { author, content, reason, by } of comments) {
    if (items.some((comment) => comment.content === content)) continue
    const { id } = await apiPost<CommentDto>(await as(author), path, { content })
    for (const reporter of by) {
      await apiPost(await as(reporter), '/api/reports', {
        teamSlug: team,
        targetType: 'COMMENT',
        targetId: id,
        reason,
      })
    }
  }
}

/**
 * The account « Continuer en tant que … » shows on the sign-in page: the seed's viewer of the
 * language by name, made here (signed up through the mailed link the first time, then signed in) so
 * that `sign-in` needs no seed — its pictures were the first, and the seed draws routes through a
 * billed router. Its address is already `@example.com`.
 */
export async function signInCardAccount(language: Language) {
  const [email, displayName] =
    language === 'fr'
      ? ['camille.martin@example.com', 'Camille Martin']
      : ['alex.morgan@example.com', 'Alex Morgan']
  const password = 'help-captures-sign-in'
  try {
    return { ...(await loginWithPassword(email, password)), password }
  } catch (e) {
    if (!(e instanceof ApiError) || e.code !== 'INVALID_CREDENTIALS') throw e
  }
  try {
    return { ...(await register({ email, displayName, password })), password }
  } catch (e) {
    throw new Error(
      `${email}: no sign-in with the captures' password, and no sign-up — the address holds ` +
        'another account on the stack',
      { cause: e }
    )
  }
}

/**
 * Leaves the stored distance and climb of demo routes for the answers that show them (retouch.ts,
 * the generator's proposals).
 */
export async function recordRoutes(
  who: AuthResponse,
  team: string,
  routes: Record<string, string>,
  keys: string[]
) {
  for (const key of keys) {
    const path = `/api/teams/${team}/routes/${routes[key]}`
    const route = await apiGet<RouteDetailDto>(who, path)
    recordRoute(key, {
      distanceM: Math.round(route.distance),
      ascentM: Math.round(route.elevationGain),
    })
  }
}
