import { readFileSync } from 'node:fs'
import { defineConfig } from 'orval'
import { parse } from 'yaml'

// The schemas zod of the operations listed in tools.yaml (ledger MCP-1). Orval's fetch client is not
// used on purpose: it does not encode path parameters, and the call is generic (src/tools/invoke.ts).
const { tools } = parse(readFileSync(new URL('./tools.yaml', import.meta.url), 'utf8'))
const operationIds = [...new Set(tools.map((tool) => tool.operationId))]

export default defineConfig({
  pedalonsMcp: {
    input: {
      target: '../contracts/openapi.json',
      filters: { mode: 'include', operationIds },
    },
    output: {
      mode: 'single',
      client: 'zod',
      target: 'src/generated/zod.ts',
      formatter: 'prettier',
      override: {
        header: false,
        zod: { generate: { param: true, query: true, header: false, body: true, response: false } },
      },
    },
  },
})
