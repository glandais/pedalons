#!/usr/bin/env bash
set -e

cd backend
mvn clean package -DskipTests
# The mobile client is generated before `pnpm check`: its generate-brand-colors and generate-map-colors read
# the Freezed model of every coloured enum (docs/LEDGER_*.md BRAND-5, BRAND-12), so a new enum needs it to exist first.
cd ../mobile
flutter pub get
dart run openapi_retrofit_generator
dart run build_runner build
cd ../frontend
pnpm check
# The planner embedded in the app is built from the generated DTOs, among others: a contract change makes it
# stale, and mobile/check.sh refuses a stale one (docs/LEDGER_*.md MOB-170).
pnpm build:mobile-planner
cd ../mobile
bash check.sh --no-tests
# The MCP server's tool table is generated from the contract (ledger MCP-1): a contract change makes it stale.
cd ../mcp
pnpm check
