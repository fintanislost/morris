# Feature Specification

## 1. Item catalog

### Goal
Allow users to create, browse, edit, archive, and search stash items.

### Functional requirements
- create an item with a required `item_type`
- item types must use controlled values
- support optional image upload
- allow storage location assignment
- support notes
- support archival without hard delete

### Card-making-specific metadata
- brand
- product name
- product line
- SKU
- barcode
- theme tags
- occasion tags
- card format tags
- color family
- color name
- coordinates with / matching product references
- sentiment entries
- consumable vs discrete classification

### UX requirements
- quick-add form optimized for speed
- full-detail edit form
- item detail page with related products
- bulk list view with filters

## 2. Sentiment search

### Goal
Make phrases inside stamp sets searchable.

### Functional requirements
- an item may have zero or more `sentiment_entries`
- each sentiment entry stores:
  - original text
  - normalized text
  - optional category tag
- search index must include sentiment text
- search results should highlight matching sentiment text when applicable

### UX requirements
- allow direct sentiment entry on item form
- show matched sentiment snippet in results
- allow filtering to only items with sentiments

## 3. Coordinating products

### Goal
Represent real stash relationships so users can find matching components.

### Functional requirements
- link items bidirectionally or via explicit relationship rows
- supported relationship types:
  - `matching_die`
  - `matching_stamp`
  - `companion_stencil`
  - `companion_paper`
  - `bundle_member`
  - `duplicate_of`
- related items render on detail page
- search results may show presence of coordinating items

## 4. Storage locations

### Goal
Help users find the physical item.

### Functional requirements
- nested storage locations
- optional location note
- optional label code / QR token
- item may belong to one primary location in MVP

### UX requirements
- quick assign from item form
- browse items by location
- display location on search results and shopping mode

## 5. Project planning

### Goal
Turn stash into actionable project planning.

### Functional requirements
- create/edit/archive project
- project fields:
  - title
  - status
  - occasion
  - card format
  - due date (optional)
  - notes
  - inspiration links or images
- attach items to project with role:
  - required
  - optional
  - tool
  - used
- specify required quantity where relevant
- reserve quantity from stash
- auto-compute have / need
- generate shopping list rows from missing items

### Business rules
- non-consumable tools can be marked used without quantity depletion
- consumables use quantity units and reservation math
- reserved quantity does not reduce owned quantity
- available quantity = owned - reserved
- missing quantity is max(0, required - available)

## 6. Shopping mode

### Goal
Provide fast mobile lookup in a store.

### Functional requirements
- simplified search box
- optional barcode input
- duplicate warning for exact SKU/barcode matches
- likely duplicate warning for similar brand + name
- show:
  - name
  - thumbnail
  - item type
  - storage location
  - status
  - owned quantity

### UX requirements
- large targets
- low-clutter view
- quick return to prior result
- responsive design

## 7. Import / export

### Goal
Reduce setup pain and preserve portability.

### Functional requirements
- CSV import wizard with field mapping
- CSV export for items, sentiments, projects, and shopping lists
- JSON full backup export
- import validation report with row-level errors

## 8. Filtering and views

### Required filters
- item type
- brand
- location
- occasion
- theme
- card format
- color family
- has coordinating items
- has sentiments

### Recommended views
- all items
- stamps and sentiments
- dies and stencils
- paper and color
- project reservations
- shopping mode

## 9. Permissions and accounts

### MVP recommendation
- single-user-per-deployment is acceptable
- if auth is implemented, keep it simple
- no public sharing in MVP

## 10. Telemetry and privacy

### Principles
- privacy-friendly defaults
- do not require analytics for core use
- keep self-hosting easy
- document what data is stored
