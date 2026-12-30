# F9. Dashboard and product page (Must, week 3)

As a store owner, I want to understand the situation in one minute.

- Dashboard: reviews this month, share of negative reviews, top 5 problems and problems that are growing.
- Product page: rating trend, problem types and that product's insights.
- Show the product's picture beside its problems, and its price on the product page.
- Date ranges: 30 days, 90 days and all time.

## Accept when
- Every number links to the reviews behind it.
- A store with no data sees a "Connect your store" message instead of empty charts.
- Pages work on a 375-pixel-wide phone screen.

## Implementation notes
- Server components read Postgres directly (`apps/web/src/lib/queries.ts`), so pages work while the AI service is idle.
- Pictures load from the store in the visitor's browser, never through our server (`ProductImage.tsx`). A missing or broken picture shows a plain icon.
- Date ranges are measured back from the newest review.
