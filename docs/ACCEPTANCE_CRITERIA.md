# Acceptance Criteria

## Epic 1: Item catalog

### Done when
- user can create, edit, archive, and view items
- item type is required
- card-making item types are available
- location can be assigned
- images are optional
- list view supports filtering
- tests cover validation and create/update flows

## Epic 2: Sentiment search

### Done when
- sentiment entries can be added and removed
- sentiment search returns relevant items
- exact sentiment matches rank above fuzzy item-name matches
- result shows matched sentiment text
- tests cover normalization and ranking basics

## Epic 3: Coordinating products

### Done when
- user can link matching products
- detail page shows related items
- duplicate relationship rows are prevented
- tests cover relationship creation and retrieval

## Epic 4: Storage locations

### Done when
- user can create nested locations
- user can assign items to locations
- location appears in search and item details
- tests cover parent-child location rules

## Epic 5: Project planning

### Done when
- user can create a project
- user can attach items with role and quantity
- system computes available, reserved, and missing
- shopping list can be generated from missing items
- tests cover the core quantity math

## Epic 6: Shopping mode

### Done when
- mobile layout is usable
- search by barcode/SKU/name works
- likely duplicates are surfaced
- owned status and location are visible
- tests cover duplicate-check service behavior

## Epic 7: Import / export

### Done when
- CSV import works with column mapping
- invalid rows are reported clearly
- items can be exported to CSV
- full export to JSON is available
- tests cover import mapping and export shape

## Cross-cutting acceptance criteria

- app is responsive
- keyboard entry works well on desktop
- forms have helpful validation
- no dead-end screens
- typecheck, lint, and test commands pass
