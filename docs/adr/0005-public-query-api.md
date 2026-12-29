# ADR 0005: No public query API yet

Status: Proposed (maintainer decision pending)

## Decision
No-go for now. Keep the static files as the developer interface. Build no query API and add no database ([ADR 0002](0002-static-releases-no-database.md)).

## Reason
- Demand: none measured. The site is not launched.
- The downloads (GeoJSON, JSON, CSV) and the release manifest `/data/release.json` already meet developer access for a static release (spec section 8: files may satisfy it until a query API is justified).
- Cost: a server, rate limits, abuse handling, monitoring and someone on call. A database adds backups and upgrades.
- Database need: none shown. In release 2026-12-29.4 the largest public file is a hazard tile of 4.8 MB, the largest data file to query is `budget-gaa.json` at 2.9 MB, and all public files together are about 54 MB (47.7 MB of it hazard tiles). Files of this size can be downloaded and filtered by the reader.

## If the decision becomes go
- Read-only `GET /api/v1/areas`, `/api/v1/datasets` and `/api/v1/projects`. No writes, no other endpoints until asked for.
- Cursor paging with a capped limit and stable order.
- Release id in the response envelope, with source references and coverage.
- One ETag per release, with cache headers.
- Documented errors and an OpenAPI description.
- Only datasets that the release already publishes.

## Cheaper step first
Publish the same files under versioned static paths, one per release, so a consumer can pin a release. No server. Cost: each kept release repeats its files (about 54 MB now), so keep a limited number or leave the hazard tiles out.

## Revisit when
- several independent users ask for something files cannot serve, or
- a dataset becomes too big to download.

## Alternatives
- Build the API now. Rejected: cost with no measured need.
- A hosted database with a generated API. Rejected: same operating duties, and ADR 0002 asks for a benchmark first.

Confidence: 92%
