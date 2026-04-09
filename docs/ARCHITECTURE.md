# Architecture

## Recommended implementation style

Build a **modular monolith** first.

Why:
- simpler for an MVP
- easier for open-source contributors
- lower setup burden
- enough flexibility for future module growth

## Suggested stack

- Next.js with TypeScript
- PostgreSQL
- Prisma or Drizzle
- Zod
- Tailwind CSS
- server actions or route handlers
- object storage abstraction for images
- Vitest + Playwright

## Runtime model

- responsive web app
- server-rendered list/detail pages where helpful
- client-side interactivity for forms and fast filters
- mobile-friendly shopping mode
- optional PWA enhancements later

## Search strategy

### MVP approach
Use PostgreSQL-native capabilities first:
- full-text search
- trigram similarity
- normalized lowercase search fields
- indexed sentiment table

### Search behavior
- search query fans out across item name, brand, product line, tags, location names, and sentiment text
- rank exact matches above fuzzy matches
- return a human-readable match reason such as:
  - matched item name
  - matched sentiment
  - matched brand
  - matched theme
  - matched location

### Why this approach
- no external service needed
- simpler self-hosting
- sufficient for early scale

## Image handling

### MVP
- local filesystem in development
- configurable S3-compatible storage in production
- store thumbnails or transformed URLs later if needed

## Data boundaries

### Core bounded contexts
- items
- search
- locations
- projects
- shopping
- import/export

These may live in one codebase but should remain conceptually separated.

## Performance targets

- search response under 500 ms for common queries on small to medium datasets
- list views usable with 5,000+ items
- project calculations under 200 ms
- no blocking image upload on initial quick-add if avoidable

## Security and privacy

- protect write routes behind auth if auth exists
- validate all uploads and file types
- avoid public data by default
- support export and delete flows

## Extensibility path

Design the item model so future craft modules can add:
- sewing-specific fields
- yarn/fiber fields
- bead/jewelry fields
- painting/media fields

Do not let future extensibility erase the card-making-first model for v0.1.
