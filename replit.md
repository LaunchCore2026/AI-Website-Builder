# LaunchCore Builder

An AI-powered website builder with a multi-step wizard and visual drag-and-drop editor, powered by Claude AI.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/launchcore-builder run dev` — run the frontend (port 18600)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required secrets: `ANTHROPIC_API_KEY`, `UNSPLASH_ACCESS_KEY`, `STABILITY_API_KEY`, `LAUNCHCORE_AUTH_SECRET`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind CSS, wouter routing, @dnd-kit for drag-and-drop
- API: Express 5
- DB: PostgreSQL + Drizzle ORM (table: `websites`)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- AI: Anthropic Claude (claude-haiku-4-5) via `@anthropic-ai/sdk`
- Images: Stability AI (generation) + Unsplash API (search)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for all API contracts)
- `lib/db/src/schema/websites.ts` — Drizzle schema for the websites table
- `artifacts/api-server/src/routes/` — Express routes (websites.ts, ai.ts, images.ts)
- `artifacts/launchcore-builder/src/pages/` — React pages (WizardPage, EditorPage, WebsiteListPage)
- `lib/api-client-react/src/generated/` — Generated React Query hooks (do not edit)
- `lib/api-zod/src/generated/` — Generated Zod schemas (do not edit)

## Architecture decisions

- Contract-first API: OpenAPI spec gates all codegen; never hand-write types covered by generated files
- Token-based auth via `?token=` URL param stored in sessionStorage — no login UI in the builder
- Website data stored as JSONB in PostgreSQL; structure is a self-contained JSON document
- iframe rendering in the editor uses `srcdoc` to render section HTML in a sandboxed context
- Orval zod output uses `mode: "single"` to avoid `*Params` type collisions between `generated/api.ts` and `generated/types/`; a post-codegen script fixes the barrel file

## Product

- **Wizard** (`/`): 7-step guided form collects business info, style, colors, fonts, pages, goals → assembles a Claude prompt → generates a full website JSON
- **Dashboard** (`/websites`): Lists all saved websites with edit/delete actions
- **Editor** (`/editor/:id`): Three-panel layout — left sidebar (pages + drag-to-reorder sections), center canvas (iframe preview with Desktop/Tablet/Mobile toggle), right panel (property editor + AI assistant + image panel)
- **AI features**: Full website generation, per-section AI editing, AI image generation (Stability AI), stock photo search (Unsplash)
- **Auto-save**: Every 30 seconds when changes are detected in the editor

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- After every OpenAPI spec change, run codegen AND restart the api-server workflow
- The codegen command patches `lib/api-zod/src/index.ts` post-run to avoid TS2308 collision errors
- `pnpm --filter @workspace/db run push` must be run after any schema changes to apply them to the dev DB
- Drizzle timestamps come out as Date objects — serialize to `.toISOString()` before sending as JSON
- Express 5: wildcard routes must use `/{*splat}` not bare `*`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
