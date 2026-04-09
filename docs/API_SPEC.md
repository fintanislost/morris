# API Specification

This is a pragmatic starter contract for a modular monolith.

## Conventions

- JSON request and response bodies
- resource IDs are opaque strings or UUIDs
- validation errors return `400`
- not found returns `404`
- conflict returns `409`

## Endpoints

## Health
- `GET /api/health`

## Items
- `GET /api/items`
  - filters:
    - `q`
    - `itemType`
    - `brand`
    - `locationId`
    - `occasion`
    - `theme`
    - `colorFamily`
    - `hasSentiments`
    - `hasRelatedItems`
- `POST /api/items`
- `GET /api/items/:id`
- `PATCH /api/items/:id`
- `DELETE /api/items/:id` (soft delete / archive preferred)

## Sentiments
- `POST /api/items/:id/sentiments`
- `PATCH /api/sentiments/:id`
- `DELETE /api/sentiments/:id`

## Relationships
- `POST /api/items/:id/relationships`
- `DELETE /api/relationships/:id`

## Locations
- `GET /api/locations`
- `POST /api/locations`
- `PATCH /api/locations/:id`
- `DELETE /api/locations/:id`

## Search
- `GET /api/search?q=...`
- `GET /api/search/sentiments?q=...`
- `GET /api/shopping/check?q=...`
- `GET /api/shopping/check?barcode=...`
- `GET /api/shopping/check?brand=...&sku=...`

## Projects
- `GET /api/projects`
- `POST /api/projects`
- `GET /api/projects/:id`
- `PATCH /api/projects/:id`
- `DELETE /api/projects/:id`
- `POST /api/projects/:id/items`
- `PATCH /api/project-items/:id`
- `DELETE /api/project-items/:id`
- `POST /api/projects/:id/generate-shopping-list`

## Shopping list
- `GET /api/shopping-list`
- `PATCH /api/shopping-list/:id`
- `DELETE /api/shopping-list/:id`

## Import / export
- `POST /api/import/csv`
- `GET /api/import/:id`
- `GET /api/export/items.csv`
- `GET /api/export/full.json`

## Example response shape for search

```json
{
  "results": [
    {
      "id": "itm_123",
      "itemType": "stamp_set",
      "brand": "Example Brand",
      "name": "Birthday Blooms",
      "thumbnailUrl": "/uploads/birthday-blooms.jpg",
      "location": "Binder 2",
      "matchReason": {
        "type": "sentiment",
        "value": "thinking of you"
      }
    }
  ]
}
```

## Business logic notes

- item delete should archive by default
- project-item updates should recalculate availability
- shopping-check endpoint should return:
  - exact matches
  - likely duplicates
  - location
  - availability
  - related products if useful
