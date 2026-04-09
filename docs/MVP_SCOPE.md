# MVP Scope

## Launch posture

Card-making-first, responsive web app, private utility tool, self-hostable.

## P0 — must ship

### 1. Card-making item catalog
Support these item types:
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

Required fields:
- item type
- name
- brand
- optional product line
- optional SKU / barcode
- image
- storage location
- notes

Strongly recommended structured fields:
- theme tags
- occasion tags
- color family
- card format tags
- sentiment text entries
- coordinating product links

### 2. Search
Global search must support:
- exact and fuzzy item name
- brand
- product line
- theme / occasion
- color family
- storage location
- sentiment text

Search results must:
- show thumbnail
- show item type
- show brand + name
- show why the item matched
- link to detail view

### 3. Item relationships
Users can link items as:
- matching die
- companion stencil
- companion paper
- bundle / set
- duplicate / same product

### 4. Storage locations
Users can create nested locations such as:
- craft room
- shelf A
- stamp binder 3
- rolling cart drawer 2

### 5. Project planning
Projects must support:
- title
- status
- occasion
- notes
- inspiration references
- attached items
- reserved quantities
- have / need calculation
- generated shopping list entries

### 6. Available / Reserved / Missing
System must compute:
- owned quantity
- reserved quantity
- available quantity
- missing quantity for project requirements

### 7. Shopping mode
A simplified mobile-friendly lookup view to:
- search by barcode, SKU, brand, or name
- surface likely duplicates
- show storage location
- show quantity/status

### 8. Import / export
Must support:
- CSV import
- CSV export or JSON export
- downloadable backup

## P1 — should follow soon after launch

- sentiment OCR assist
- image-to-text assist for product packaging
- printed location labels / QR labels
- saved color palettes
- project templates
- better duplicate detection
- batch edit
- PWA offline caching
- richer filters
- “what can I make from my stash?” suggestions

## P2 — later

- broader craft modules
- public or shared galleries
- manufacturer catalog sync
- creator packs / project recipe sharing
- advanced analytics
- native mobile app

## Hard boundaries for MVP

Do not add before v0.1:
- feed / commenting
- public profiles
- seller tools
- checkout / storefront
- ads / affiliate links
- large language features without a concrete workflow need
