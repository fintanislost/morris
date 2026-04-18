# Morris

A personal craft stash manager and project planner, built for **card makers first**.

Morris helps you answer three questions fast:

1. **What do I already own?**
2. **Can I find the exact thing I need right now?**
3. **What do I have, what is reserved, and what am I missing for this project?**

## Key features

- **Card-making-native item types** — stamp sets, dies, stencils, embossing folders, ink pads, cardstock, paper pads, embellishments, and tools
- **Sentiment search** — search actual phrases inside stamp sets (e.g. "thinking of you") and see which product contains them
- **Coordinating products** — link matching dies, companion stencils, and bundle members so you can find related supplies instantly
- **Storage locations** — nested locations (Craft Room > Stamp Binder 1) so you know where things physically live
- **Match reasons** — search results explain *why* each item matched (name, brand, sentiment, location, tag, or color)

## Prerequisites

- [Node.js](https://nodejs.org/) 22+
- [pnpm](https://pnpm.io/) 10+

## Getting started

```bash
# Clone the repository
git clone https://github.com/your-username/morris.git
cd morris

# Install dependencies
pnpm install

# Create the database and seed sample data
pnpm db:seed

# Start the development server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to see Morris.

The seed script creates a default user with sample stamp sets, dies, ink pads, cardstock, sentiments, storage locations, and a coordinating product relationship so you can explore the app immediately.

## Desktop app

Morris also ships as a native desktop app (Linux, macOS, Windows) via Tauri 2. Node.js is bundled — end users do not need Node or any other runtime installed. See [docs/DESKTOP.md](docs/DESKTOP.md) for architecture notes and [docs/RELEASING.md](docs/RELEASING.md) for how to cut a release.

```bash
pnpm tauri:dev      # run Morris in a native window with hot reload
pnpm tauri:build    # build a self-contained installer for the host platform
```

For a local build producing Linux `.AppImage` / `.deb` / `.rpm` plus a Windows portable ZIP (`morris.exe` + runtime, extract-and-run), see [docs/LOCAL-BUILD.md](docs/LOCAL-BUILD.md):

```bash
pnpm build:local
```

## Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start dev server (Turbopack) |
| `pnpm build` | Production build |
| `pnpm start` | Start production server |
| `pnpm test` | Run tests (Vitest) |
| `pnpm test:watch` | Run tests in watch mode |
| `pnpm typecheck` | TypeScript type checking |
| `pnpm db:seed` | Create tables and seed sample data |
| `pnpm db:studio` | Open Drizzle Studio (database browser) |

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router, Turbopack) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS v4 |
| Database | SQLite via better-sqlite3 (portable to PostgreSQL) |
| ORM | Drizzle ORM |
| Validation | Zod |
| Testing | Vitest |
| Fonts | Crimson Pro (serif), Albert Sans (sans-serif) |

## Project structure

```
src/
  app/                  # Next.js App Router pages and API routes
    api/
      health/           # Health check
      items/            # Item CRUD + sentiments + relationships
      locations/        # Location CRUD
      search/           # Global search with match reasons
    items/              # Item pages (list, detail, edit, new)
    locations/          # Location management page
    search/             # Search page
  components/ui/        # Shared UI primitives (button, input, badge, etc.)
  features/
    items/              # Item list, detail, and form components
    search/             # Search page component
  lib/
    db/                 # Drizzle schema, database connection, seed script
    validations/        # Zod schemas (item, sentiment, relationship, location)
  server/               # Data access layer (items, sentiments, relationships, locations, search)
tests/                  # Unit and integration tests
docs/                   # Product and technical documentation
db/                     # Reference SQL schema
api/                    # OpenAPI spec
public/assets/          # Static assets (logo)
```

## Database

Morris uses SQLite for local development. The schema is designed to be portable to PostgreSQL for production deployments.

The database file is stored at `./data/morris.db` (gitignored). To reset it, delete the file and re-run `pnpm db:seed`.

### Data model highlights

- **Items** have a required `item_type` from a controlled list of card-making types
- **Sentiments** are stored as separate searchable records, not buried in freeform notes
- **Relationships** between coordinating products are bidirectional and typed (matching die, companion stencil, etc.)
- **Storage locations** support nesting (parent/child)
- **Tags** (theme, occasion, card format) are stored as JSON arrays, portable to PostgreSQL `text[]`

## API

All endpoints are under `/api`. JSON request and response bodies.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Health check |
| `GET` | `/api/items` | List items (filters: `itemType`, `brand`, `locationId`) |
| `POST` | `/api/items` | Create item |
| `GET` | `/api/items/:id` | Get item with sentiments + relationships |
| `PATCH` | `/api/items/:id` | Update item |
| `DELETE` | `/api/items/:id` | Archive item (soft delete) |
| `POST` | `/api/items/:id/sentiments` | Add sentiment to item |
| `POST` | `/api/items/:id/relationships` | Link coordinating product |
| `GET` | `/api/locations` | List locations (nested tree) |
| `POST` | `/api/locations` | Create location |
| `PATCH` | `/api/locations/:id` | Update location |
| `DELETE` | `/api/locations/:id` | Delete location |
| `GET` | `/api/search?q=...` | Search with match reasons |
| `GET/POST` | `/api/projects`, `/api/projects/:id` | Project CRUD |
| `POST` | `/api/projects/:id/items` | Attach item to project |
| `PATCH/DELETE` | `/api/project-items/:id` | Update/remove project item |
| `POST` | `/api/projects/:id/generate-shopping-list` | Generate shopping list |
| `GET` | `/api/shopping/check?q=&barcode=&sku=` | Duplicate check |
| `POST` | `/api/import/csv` | CSV import (see [docs/IMPORT.md](docs/IMPORT.md) for the schema) |
| `GET` | `/api/export/items.csv` | CSV export |
| `GET` | `/api/export/full.json` | JSON full backup |

## Production deployment

### Build and run

```bash
pnpm build
pnpm db:seed    # first time only
pnpm start      # starts on port 3000
```

### Environment variables

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `./data/morris.db` | Path to SQLite database file |
| `PORT` | `3000` | Server port |

Copy `.env.example` to `.env` and adjust as needed.

### Docker

```bash
docker build -t morris .
docker run -p 3000:3000 -v morris-data:/app/data morris
```

The `-v` flag persists the database across container restarts.

### Backups

Download a full backup anytime from the running app:

```bash
curl http://localhost:3000/api/export/full.json > backup.json
```

Or use the "Backup JSON" button on the stash page.

## Roadmap

All MVP milestones are complete:

- [x] Core data model and migrations
- [x] Item CRUD for card-making item types
- [x] Sentiment search with match reasons
- [x] Storage locations (nested)
- [x] Coordinating product relationships
- [x] Project planning (Available / Reserved / Missing)
- [x] Shopping mode and duplicate checks
- [x] CSV/JSON import/export
- [x] Accessibility and hardening

## Contributing

Morris is open source. Contributions are welcome.

1. Fork the repository
2. Create a feature branch
3. Make your changes with tests
4. Ensure `pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build` all pass
5. Open a pull request

## License

MIT
