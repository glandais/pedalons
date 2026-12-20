import { describe, expect, it } from 'vitest'
import { TOOLS } from '../src/generated/tools.js'
import { addLinks } from '../src/tools/links.js'
import { shape } from '../src/tools/prune.js'

const tool = (name: string) => TOOLS.find((t) => t.name === name)!
const SITE = 'https://www.pedalons.fr'

describe('addLinks', () => {
  it('chooses the page of a publication by its type, and the team from the row', () => {
    const answer = {
      publications: [
        { type: 'RIDE', slug: 'sortie', team: { slug: 'n-peloton' } },
        { type: 'TRIP', slug: 'tour', team: { slug: 'gaby' } },
        { type: 'POST', slug: 'annonce', team: { slug: 'gaby' } },
        { type: 'AD', slug: 'inconnu', team: { slug: 'gaby' } },
      ],
    }
    addLinks(tool('list_publications'), answer, {}, SITE)
    expect(answer.publications.map((p) => (p as { webUrl?: string }).webUrl)).toEqual([
      `${SITE}/equipes/n-peloton/sorties/sortie`,
      `${SITE}/equipes/gaby/voyages/tour`,
      `${SITE}/equipes/gaby/articles/annonce`,
      undefined,
    ])
  })

  it('takes the team from the arguments when the row has none, and encodes the values', () => {
    const answer = { routes: [{ slug: 'col de la croix/haute' }] }
    addLinks(tool('search_team_routes'), answer, { teamSlug: 'a b' }, `${SITE}/`)
    expect(answer.routes[0]).toHaveProperty(
      'webUrl',
      `${SITE}/equipes/a%20b/parcours/col%20de%20la%20croix%2Fhaute`
    )
  })

  it('gives no link when a slug is missing', () => {
    const noTeam = { slug: 'x' }
    addLinks(tool('get_ride'), noTeam, {}, SITE)
    expect(noTeam).not.toHaveProperty('webUrl')
    const noSlug = { team: { slug: 't' } }
    addLinks(tool('get_ride'), noSlug, {}, SITE)
    expect(noSlug).not.toHaveProperty('webUrl')
  })

  it('links a team by its own slug and the rides of a series', () => {
    const teams = { teams: [{ slug: 'gaby' }] }
    addLinks(tool('list_teams'), teams, {}, SITE)
    expect(teams.teams[0]).toHaveProperty('webUrl', `${SITE}/equipes/gaby`)
    const series = {
      rides: [
        { slug: 'r1', team: { slug: 't' } },
        { slug: 'r2', team: { slug: 't' } },
      ],
    }
    addLinks(tool('create_rides_from_template'), series, {}, SITE)
    expect(series.rides.map((r) => (r as { webUrl?: string }).webUrl)).toEqual([
      `${SITE}/equipes/t/sorties/r1`,
      `${SITE}/equipes/t/sorties/r2`,
    ])
  })

  it('survives the projection of get_route_climbs and the pruning of a list', () => {
    const climbs = tool('get_route_climbs')
    const route = {
      id: 'r',
      slug: 'col',
      name: 'Col',
      team: { slug: 't' },
      tracks: [{ climbs: [] }],
      x: 1,
    }
    addLinks(climbs, route, {}, SITE)
    expect(shape(route, climbs.response)).toEqual({
      id: 'r',
      slug: 'col',
      name: 'Col',
      tracks: [{ climbs: [] }],
      webUrl: `${SITE}/equipes/t/parcours/col`,
    })
    const list = tool('list_team_publications')
    const rows = {
      publications: [
        { type: 'RIDE', slug: 's', team: { slug: 't', accessible: true }, media: { markdown: '' } },
      ],
    }
    addLinks(list, rows, {}, SITE)
    expect(shape(rows, list.response)).toEqual({
      publications: [
        { type: 'RIDE', slug: 's', team: { slug: 't' }, webUrl: `${SITE}/equipes/t/sorties/s` },
      ],
    })
  })

  it('reads the slugs where a notification and a route usage carry them', () => {
    const answer = {
      items: [
        { subjectType: 'TRIP', subjectSlug: 'tour', teamSlug: 'gaby' },
        { subjectType: 'TEAM', subjectSlug: 'gaby', teamSlug: 'gaby' },
        { subjectType: 'REPORT', subjectSlug: 'x', teamSlug: 'gaby' },
      ],
    }
    addLinks(tool('list_my_notifications'), answer, {}, SITE)
    expect(answer.items.map((i) => (i as { webUrl?: string }).webUrl)).toEqual([
      `${SITE}/equipes/gaby/voyages/tour`,
      `${SITE}/equipes/gaby`,
      undefined,
    ])
    const usages = { usages: [{ type: 'RIDE', slug: 'r', teamSlug: 'autre' }] }
    addLinks(tool('get_route_usages'), usages, { teamSlug: 't' }, SITE)
    expect(usages.usages[0]).toHaveProperty('webUrl', `${SITE}/equipes/autre/sorties/r`)
  })
})
