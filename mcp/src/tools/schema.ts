import * as z from 'zod'

/** What tools.yaml says about the input the model sees (generated, see scripts/generate-mcp-tools.mjs). */
export interface ShapeNode {
  /** Keep only these properties of an object (the others are stripped from what a client sends). */
  pick?: readonly string[]
  /** An omitted value keeps the stored one and null clears it: the schema accepts null. */
  nullable?: boolean
  /** Replaces the description of the contract (which may say the opposite of the tool's rule). */
  description?: string
  items?: ShapeNode
  fields?: Readonly<Record<string, ShapeNode>>
}

const CLEARABLE = 'Omitted keeps the current value; null clears it.'

function reshapeNode(schema: z.ZodType, node: ShapeNode): z.ZodType {
  const optional = schema instanceof z.ZodOptional
  let core: z.ZodType = optional ? (schema as z.ZodOptional<z.ZodType>).unwrap() : schema
  const wasNullable = core instanceof z.ZodNullable
  if (wasNullable) core = (core as z.ZodNullable<z.ZodType>).unwrap()
  const description = node.description ?? schema.description ?? core.description

  if (core instanceof z.ZodArray && node.items) {
    core = z.array(reshapeNode(core.element as z.ZodType, node.items))
  } else if (core instanceof z.ZodObject && (node.pick || node.fields)) {
    core = reshapeObject(core, node)
  }
  if (node.nullable || wasNullable) core = core.nullable()
  if (optional) core = core.optional()
  const text = node.nullable
    ? [description && (/[.!?]$/.test(description) ? description : `${description}.`), CLEARABLE]
        .filter(Boolean)
        .join(' ')
    : description
  return text ? core.describe(text) : core
}

function reshapeObject(object: z.ZodObject, node: ShapeNode): z.ZodObject {
  const shape: Record<string, z.ZodType> = {}
  for (const [key, field] of Object.entries(object.shape as Record<string, z.ZodType>)) {
    if (node.pick && !node.pick.includes(key)) continue
    const child = node.fields?.[key]
    shape[key] = child ? reshapeNode(field, child) : field
  }
  return z.object(shape)
}

/** Applies the declared shape to the input schema of a tool: picks nested properties, allows null. */
export function reshapeInput(schema: z.ZodObject, node: ShapeNode): z.ZodObject {
  return reshapeObject(schema, node)
}
