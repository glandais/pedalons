####
# Pedalons MCP server (`pedalons-mcp serve`), build context: mcp/ (the generated files are committed,
# contracts/ is not needed). The Node version is the one in frontend/.nvmrc and frontend/Dockerfile:
# change the three together.
####
FROM node:26.15.1-alpine AS base

WORKDIR /app

ENV pnpm_config_store_dir=/pnpm-store \
    pnpm_config_update_notifier=false

RUN npm install --global --force corepack@latest && \
    corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Fetches the pnpm version pinned by packageManager in package.json.
RUN corepack install

####
# Production dependencies only: no optional dependency (the system keyring is for the local package,
# a server has none), no install script.
####
FROM base AS prod-deps

RUN --mount=type=cache,id=pnpm-store-mcp,target=/pnpm-store \
    pnpm install --prod --frozen-lockfile --no-optional --ignore-scripts

####
# Build: full tree, then tsc.
####
FROM base AS build

RUN --mount=type=cache,id=pnpm-store-mcp,target=/pnpm-store \
    pnpm install --frozen-lockfile

COPY . .

RUN pnpm build

####
# Runtime: nothing is written to disk, so the container can run read_only. The code is owned by root and
# only readable by `node`, which runs it. LICENSE travels with it (PolyForm requires the text and the notice).
####
FROM node:26.15.1-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY --from=prod-deps /app/node_modules/ ./node_modules/
COPY --from=build /app/package.json /app/LICENSE ./
COPY --from=build /app/skills/ ./skills/
COPY --from=build /app/dist/ ./dist/

EXPOSE 8080

USER node

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1

CMD ["node", "dist/cli.js", "serve"]
