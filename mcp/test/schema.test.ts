import * as z from 'zod'
import { describe, expect, it } from 'vitest'
import { TOOLS } from '../src/generated/tools.js'
import { reshapeInput, strictInput } from '../src/tools/schema.js'

const tool = (name: string) => TOOLS.find((t) => t.name === name)!
const json = (name: string) =>
  z.toJSONSchema(tool(name).inputSchema, { io: 'input' }) as Record<string, any>

describe('reshapeInput', () => {
  const base = z.object({
    a: z.string().describe('A'),
    b: z.string().optional().describe('B.'),
    media: z.object({ markdown: z.string(), assets: z.object({ images: z.array(z.string()) }) }),
    items: z.array(z.object({ id: z.string().optional(), c: z.int().optional() })).optional(),
  })

  it('makes an optional field accept null, says so, and keeps it optional', () => {
    const out = reshapeInput(base, { fields: { b: { nullable: true } } })
    expect(out.safeParse({ a: 'x', media: { markdown: '', assets: { images: [] } } }).success).toBe(
      true
    )
    expect(
      out.safeParse({ a: 'x', b: null, media: { markdown: '', assets: { images: [] } } }).success
    ).toBe(true)
    expect(out.shape.b.description).toBe('B. Omitted keeps the current value; null clears it.')
    expect(
      base.safeParse({ a: 'x', b: null, media: { markdown: '', assets: { images: [] } } }).success
    ).toBe(false)
  })

  it('picks properties and strips the others from what a client sends', () => {
    const out = reshapeInput(base, { fields: { media: { pick: ['markdown'] } } })
    const parsed = out.parse({ a: 'x', media: { markdown: 'm', assets: { images: ['evil'] } } })
    expect(parsed.media).toEqual({ markdown: 'm' })
  })

  it('reaches the items of a list', () => {
    const out = reshapeInput(base, {
      fields: { items: { items: { fields: { c: { nullable: true } } } } },
    })
    expect(
      out.parse({ a: 'x', media: { markdown: '', assets: { images: [] } }, items: [{ c: null }] })
        .items
    ).toEqual([{ c: null }])
  })
})

describe('strictInput', () => {
  const schema = strictInput(
    z.object({
      list: z
        .array(z.object({ a: z.string().optional().describe('A') }))
        .max(2)
        .nullable()
        .optional(),
      size: z.int().default(5),
      deep: z.object({ b: z.string() }).default({ b: 'x' }).describe('Deep'),
      media: z.object({ markdown: z.string() }).optional(),
    })
  )

  it('refuses unknown fields at every depth, but under media', () => {
    expect(schema.safeParse({ nope: 1 }).success).toBe(false)
    expect(schema.safeParse({ list: [{ nope: 1 }] }).success).toBe(false)
    expect(schema.safeParse({ deep: { b: 'y', nope: 1 } }).success).toBe(false)
    expect(schema.parse({ media: { markdown: 'm', assets: {} } }).media).toEqual({ markdown: 'm' })
  })

  it('keeps the checks, defaults and descriptions', () => {
    expect(schema.safeParse({ list: [{}, {}, {}] }).success).toBe(false)
    expect(schema.parse({}).size).toBe(5)
    const out = z.toJSONSchema(schema, { io: 'input' }) as Record<string, any>
    expect(out.properties.deep.description).toBe('Deep')
    expect(JSON.stringify(out.properties.list)).toContain('"description":"A"')
  })
})

describe('the input schemas of the content tools', () => {
  it.each([
    'create_ride',
    'update_ride',
    'create_trip',
    'update_trip',
    'create_post',
    'update_post',
  ])('%s shows the model media {markdown} and no file', (name) => {
    const schema = json(name)
    expect(Object.keys(schema.properties.media.properties)).toEqual(['markdown'])
    expect(JSON.stringify(schema)).not.toMatch(/assets|attachments|thumbnail/)
    expect(JSON.stringify(schema).length + tool(name).description.length).toBeLessThan(7000)
  })

  it('shows the stages of a trip with media {markdown} too', () => {
    const stage = json('update_trip').properties.stages.items
    expect(Object.keys(stage.properties.media.properties)).toEqual(['markdown'])
    expect(stage.required).toEqual(['name', 'dateTime', 'media'])
  })

  it('lets the fields an update can clear be null, and only those', () => {
    const ride = json('update_ride')
    const nullable = (p: any) => JSON.stringify(p).includes('"null"')
    for (const field of ['startPlaceId', 'endPlaceId', 'publishAt'])
      expect(nullable(ride.properties[field]), field).toBe(true)
    for (const field of ['name', 'dateTime', 'status', 'expectedVersion', 'media'])
      expect(nullable(ride.properties[field]), field).toBe(false)
    const group = ride.properties.groups.items.properties
    for (const field of ['leaderId', 'maxParticipants', 'averageSpeed', 'practice', 'routeSlug'])
      expect(nullable(group[field]), field).toBe(true)
    expect(nullable(group.time)).toBe(true)
    expect(ride.properties.startPlaceId.description).toContain(
      'Omitted keeps the current value; null clears it.'
    )
    // Still optional, so that omitting it is possible.
    expect(ride.required).toEqual(
      expect.not.arrayContaining(['startPlaceId', 'endPlaceId', 'publishAt', 'expectedVersion'])
    )
    expect(nullable(json('update_trip').properties.stages.items.properties.routeSlug)).toBe(true)
    expect(nullable(json('create_ride').properties.startPlaceId)).toBe(false)
  })

  it('keeps all the schemas and descriptions far under the old 160 000 characters', () => {
    const total = TOOLS.reduce(
      (sum, t) =>
        sum +
        JSON.stringify(z.toJSONSchema(t.inputSchema, { io: 'input' })).length +
        t.description.length,
      0
    )
    expect(total).toBeLessThan(80_000)
  })
})

describe('the descriptions the audit asked for', () => {
  it('says list_teams lists public teams the person has not joined', () => {
    const d = tool('list_teams').description
    expect(d).toMatch(/public teams they have not joined/)
    expect(d).toMatch(/role is absent/)
    expect(d).toMatch(/minRole=MEMBER/)
    expect(d).not.toMatch(/teams the person belongs to/)
  })

  it('says list_my_participations starts with the oldest and takes from=now', () => {
    expect(tool('list_my_participations').description).toMatch(/oldest first/)
    expect(tool('list_my_participations').description).toMatch(/from=now/)
  })

  it('explains the cleared and carried fields of the update tools', () => {
    for (const name of ['update_ride', 'update_trip', 'update_post']) {
      const d = tool(name).description
      expect(d, name).toMatch(/null clears/)
      expect(d, name).toMatch(/wall times/i)
      expect(d, name).not.toMatch(/send everything back/)
    }
    expect(tool('update_ride').description).toMatch(/group left out is removed/)
    expect(tool('update_trip').description).toMatch(/stage left out is removed/)
    expect(tool('update_ride').description).toMatch(/expectedVersion/)
  })

  it('does not contradict itself on the carried fields', () => {
    for (const name of ['update_ride', 'update_trip']) {
      const props = json(name).properties
      expect(props.expectedVersion.description, name).not.toMatch(/last save wins/)
      expect(props.expectedVersion.description, name).toMatch(/no conflict is detected/)
    }
    const group = json('update_ride').properties.groups.items.properties
    for (const field of ['practice', 'leaderId', 'time']) {
      expect(group[field].description, field).not.toMatch(/Omit or send null/)
      expect(group[field].description, field).toContain('null clears it')
    }
    expect(group.time.description).toMatch(/leaves with the ride/)
  })

  it('says each stage of a trip is read in its own zone', () => {
    expect(tool('update_trip').description).toMatch(/stages\[\]\.timezone/)
    expect(tool('update_trip').description).not.toMatch(/in the trip's timezone, without/)
    expect(tool('create_trip').description).not.toMatch(/in the team's zone/)
  })

  it('tells to keep the ::asset lines, which are the pictures', () => {
    for (const name of ['update_ride', 'update_trip', 'update_post'])
      expect(tool(name).description, name).toMatch(/::asset\{id=/)
    for (const name of ['get_ride', 'get_trip', 'get_post'])
      expect(tool(name).description, name).toMatch(/::asset\{id=/)
    expect(tool('list_my_participations').description).toMatch(/participating=true/)
  })
})

describe('the size of a page', () => {
  it('caps the lists of publications so that a full page fits 60 000 characters', () => {
    for (const name of ['list_publications', 'list_team_publications', 'list_my_participations'])
      expect(json(name).properties.size.maximum, name).toBe(35)
  })
})
