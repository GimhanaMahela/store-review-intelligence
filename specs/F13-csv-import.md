# F13. CSV import (Should, week 4)

Accept up to 1,000 rows with text, date, rating and product columns, and show
row errors before saving.

## Acceptance
- Columns are matched by name (common aliases such as `review`, `stars`,
  `created_at`). An optional `email` column is hashed, never stored.
- The first request is a dry run: the page lists every row error by line number
  before anything is saved. Rows with errors are skipped on import.
- More than 1,000 rows is refused. 3 imports per workspace per day.
- Importing the same file twice adds nothing (each row has a stable id).
- Imported reviews go to a "CSV imports" store and are analysed like synced ones.

## Implementation
`apps/web/src/lib/csv-import.ts`, `app/api/import/csv/route.ts`,
`components/CsvImport.tsx`. Example file: `apps/web/public/sample-reviews.csv`.

## Tests
`csv-import.test.ts` (including the customer hash matching Python),
e2e `owner imports a CSV…`.
