# AGENTS.md

## Mission

Build **Morris**, an open-source personal craft stash and project planning app with a **card-making-first MVP**.

The product should feel like a **searchable brain for a crafter's stash**, not a generic inventory database.

## Product priorities

Always optimize for these outcomes, in this order:

1. A user can find the exact stamp, die, stencil, sentiment, paper, or color they already own in under 10 seconds.
2. A user can see whether an item is **available**, **reserved for another project**, or **missing**.
3. A user can add stash items quickly enough that setup does not feel like bookkeeping.
4. A user can attach stash items to a project and generate a practical shopping list.
5. The app stays private, understandable, self-hostable, and export-friendly.

## MVP boundaries

### Must support at launch
- card-making-specific item types:
  - stamp set
  - coordinating die
  - standalone die
  - stencil
  - embossing folder
  - ink pad
  - cardstock
  - patterned paper / paper pad
  - embellishment
  - tool / machine
- search across:
  - item name
  - brand
  - product line
  - theme tags
  - occasion tags
  - card format tags
  - sentiment text
  - color family
  - storage location
- project planning:
  - items used
  - items required
  - items reserved
  - missing items
- duplicate prevention:
  - barcode, SKU, or strong fuzzy matches
- import paths:
  - CSV
  - manual add
  - barcode-ready item entry path
- export path:
  - CSV or JSON export of user data

### Explicitly out of scope for MVP
- social feed
- pattern marketplace
- seller inventory / POS
- affiliate commerce
- AI image generation
- multi-tenant enterprise complexity
- community profiles and public galleries
- deep manufacturer integrations that block launch

## Golden rules

1. **Card crafting is first-class.** Do not flatten the model into a generic “craft item” UI that ignores stamps, sentiments, coordinating dies, ink colors, and paper specifics.
2. **Sentiment text is first-class.** It must be searchable as structured data, not buried in freeform notes.
3. **Relationships matter.** Coordinating products must be representable in the data model and visible in the UI.
4. **Fast add beats perfect metadata.** Prefer a usable quick-add flow over requiring complete records.
5. **Project planning is not optional.** Inventory without project context is not enough.
6. **Avoid accidental complexity.** Build a clean vertical slice before adding sophistication.
7. **Keep it exportable.** Users should never feel trapped.

## Recommended stack

Unless the repo already specifies otherwise, prefer:

- TypeScript
- Next.js (App Router)
- React
- Tailwind CSS
- a component kit such as shadcn/ui
- PostgreSQL
- Prisma or Drizzle ORM
- Zod for validation
- Vitest and Playwright
- TanStack Table for stash views if useful

Notes:
- For local development, SQLite is acceptable only if the data model stays portable to PostgreSQL.
- For search, start with PostgreSQL full-text + trigram/fuzzy matching before introducing an external search engine.

## Suggested repo structure

- `app/` or `src/app/` — routes and pages
- `components/` — shared UI components
- `features/items/` — stash item flows
- `features/projects/` — project planning flows
- `features/search/` — global search and sentiment search
- `features/shopping/` — shopping mode and duplicate checks
- `features/import/` — CSV and bulk import
- `lib/` — shared utilities, types, validation
- `server/` — services and data access
- `db/` — schema and migrations
- `tests/` — unit, integration, and e2e tests
- `docs/` — living product and technical docs

## Git workflow

### Branch strategy

- `main` is the stable branch. **Never merge to main without explicit permission from the project owner.**
- Work on feature branches. Branch from `main`, merge back via PR.
- Delete branches after merge.

### Branch naming

```
<type>/<short-description>
```

Examples:
- `feat/project-planning`
- `fix/search-empty-query`
- `chore/update-deps`
- `refactor/item-service-cleanup`

### Commit message format

```
<type>: <description>

<optional body>
```

**Types:**

| Type | When to use |
|---|---|
| `feat` | New feature or user-facing capability |
| `fix` | Bug fix |
| `refactor` | Code restructuring with no behavior change |
| `chore` | Dependency updates, config changes, tooling |
| `test` | Adding or updating tests only |
| `docs` | Documentation changes only |
| `perf` | Performance improvement |
| `ci` | CI/CD pipeline changes |
| `style` | Formatting, whitespace, missing semicolons (no logic change) |

**Rules:**
- Use imperative mood: "add search endpoint" not "added search endpoint"
- Keep the first line under 72 characters
- Reference issue numbers in the body when applicable
- One logical change per commit — do not bundle unrelated changes

### Merge rules

1. **Never merge to `main` without permission.** Always ask first.
2. **Never force push to `main`.** If you need to fix a mistake, create a new commit.
3. All merges to `main` should pass `pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build`.
4. Prefer squash merges for feature branches to keep `main` history clean.
5. Write PR descriptions that explain *what* and *why*, not just *what changed*.

### Tagging and releases

- Tag releases on `main` with semver: `v0.1.0`, `v0.2.0`, etc.
- Use annotated tags: `git tag -a v0.1.0 -m "First vertical slice"`

## Working style for a coding agent

- Start with a thin but real vertical slice.
- Land schema, validation, API, and UI together for each feature.
- Add tests for business logic before polishing UI.
- Keep docs in sync when behavior changes.
- Prefer explicit types and simple components over clever abstractions.
- Use feature flags or TODO markers only when they do not create dead ends.

## Required vertical slice order

Build in this order unless there is a strong reason not to:

1. Core data model
2. Item CRUD for card-making item types
3. Search, including sentiment text
4. Storage locations
5. Project planning with Available / Reserved / Missing
6. Shopping mode + duplicate checks
7. Import/export
8. PWA/mobile polish

## Invariants to preserve

- Every item has a type.
- Sentiments are stored as separate searchable records.
- Relationships between coordinating products are many-to-many.
- Quantity semantics support both discrete items and consumables.
- “Available” is computed, not manually entered.
- A project can reserve items without marking them consumed.
- Search results must show why an item matched.

## Definition of done for every feature

A feature is only done when:
- the data model supports it
- the UI exposes it
- validation exists
- tests cover the important business logic
- **E2E tests cover any new user-facing flows** (see E2E test review below)
- docs mention it if behavior changed
- empty states and error states are handled

## Quality bar

- no broken type checks
- no failing tests (unit and E2E)
- no inaccessible forms
- mobile-friendly for quick in-store use
- no placeholder buttons
- no dead-end navigation

## E2E test review

After completing each feature, review the Playwright E2E tests in `e2e/`:

1. **Add tests** for any new pages, forms, or user interactions.
2. **Update tests** if existing behavior changed (renamed fields, new UI states, etc.).
3. **Remove tests** for features that were intentionally removed.
4. Run `pnpm test:e2e` and confirm all tests pass before considering a feature done.

E2E tests are organized by feature area:
- `stash-home.spec.ts` — home page and item grid
- `item-create.spec.ts` — create form and full CRUD lifecycle
- `item-detail.spec.ts` — detail page, sentiments, relationships
- `item-edit.spec.ts` — edit form with pre-populated data
- `item-archive.spec.ts` — soft delete flow
- `search.spec.ts` — search with match reasons
- `locations.spec.ts` — location management
- `tag-input.spec.ts` — tag input component behavior
- `navigation.spec.ts` — global nav and routing
- `api-health.spec.ts` — API smoke test

## What success looks like

A crafter can:

- add a stamp set and its matching die
- search for “thinking of you” and find the right stamp set
- start a birthday card project
- reserve cardstock, dies, and embellishments for that project
- see what is missing
- open shopping mode in a store and avoid rebuying supplies
