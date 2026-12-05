# Smart Dining & Savings

A mobile-first Next.js map for discovering Karachi restaurants and matching dining offers to card products. The public map, place details, and card selector work as a guest.

## Run locally

Use Node.js 22 or later.

```sh
npm ci
npm run dev
```

Open [Smart Dining locally](http://localhost:3000). Pan or zoom, search across Karachi, and select a pin or place row for details. Use **My cards** to filter offers. Card product IDs are stored in your browser. **Use my location** requests browser permission and centers the map when the device is in the covered area.

To try a sourced offer, choose **Meezan Bank Visa Infinite Debit** and open **Mizaaj Restaurant** from the Offers tab. The detail view shows the restaurant’s published 30% offer and Rs. 5,000 cap. Confirm validity with the restaurant before you go.

## Karachi data

- The map catalog combines **6,654 Karachi dining branches** and **3,515 active dining and card offers** across **247 card products** scraped from [Peekaboo Guru Karachi](https://peekaboo.guru/karachi), merged with **4,725 OpenStreetMap venues** (deduplicated by name and proximity) and curated merchant/bank notices (**10,779 total places**, **1,059 with active offers**).
- Offers are parsed from Peekaboo Guru deals, public bank notices, and restaurant offer lists. A listed rate does not establish current availability at every terminal. The app shows publication and expiry dates, discount caps, day restrictions, and source links.
- The map uses Leaflet, MapLibre and OpenFreeMap. Its navigation and floating controls use Glisse. Geolocation requires a secure browser context such as HTTPS or localhost.

See the [Karachi data notes](data/karachi/README.md) for data pipeline and regeneration scripts.

## Existing account tools

The earlier comparison API and account-based tools use a separate database initialized on first use. With the default local configuration, this database contains fictional offers. Access the staff areas directly at `/partners` or `/admin`.

| Role | What you can do |
| --- | --- |
| Diner | Save card products and preferences, browse personalized matches, compare bills, save favorite restaurants, and record actual savings. |
| Restaurant partner | Submit branch listings, add and edit card offers, and pause offers. New and edited listings and offers go through admin review. |
| Administrator | Publish or hide listings, review offer terms, and add or deactivate bank card products. |

To create an administrator, copy `.env.example` to `.env.local`, set `ADMIN_EMAIL` and `ADMIN_PASSWORD`, then run `npm run admin:create` before starting the embedded database server. Use a unique password of at least 10 characters. For an existing local server, stop it before running the command and restart it afterward so the embedded database has one writer.

## Configuration

| Setting | Purpose |
| --- | --- |
| `DATABASE_URL` | Use a PostgreSQL server instead of local PGlite. Use server PostgreSQL for multi-instance hosting. |
| `DINING_DATA_DIR` | Override the data directory for the local single-process database. |
| `DEMO_DATA` | Use `1` to seed fictional listings and `0` to start with an empty catalog. Demo data is on by default for the embedded database and off for a PostgreSQL server. |
| `SECURE_COOKIES` | Set to `1` when serving behind HTTPS. It defaults on for a configured `DATABASE_URL`. |
| `OPENAI_API_KEY` | Optionally allow signed-in users to send their questions to OpenAI for filter extraction. The included keyword interpreter works without a key. |
| `OPENAI_DINING_MODEL` | Override the optional model for filter extraction. |

The app uses email/password accounts with hashed passwords and server-side sessions. It saves card product IDs only. The assistant uses the published offer catalog and the same calculator as Best Deals. The optional model receives the question and public location and cuisine names.

## Offer estimates and API

Each estimate uses one card offer and applies the percentage to the subtotal subject to the maximum discount. It then calculates service on the discounted subtotal and tax on that subtotal plus service. Diner-facing results include the terms and give diners an estimate to confirm at the restaurant.

- `GET /api/catalog` returns published branches and available card products.
- `POST /api/deals/compare` accepts `cardProductIds`, `subtotal`, and `diningDate` (YYYY-MM-DD). Optional filters include `branchId`, `city`, `area`, `cuisine`, and `budget`. API currency amounts use integer paisa.

## Verify

```sh
npm test
npm run build
npm start
```

Live bank verification, payments, QR redemption, and push notifications require separate integrations.

## References

- [Next.js App Router](https://nextjs.org/docs/app)
- [PGlite](https://pglite.dev/docs/)
- [OpenAI Responses API](https://platform.openai.com/docs/api-reference/responses)
- Photos from Unsplash. [Dining room](https://images.unsplash.com/photo-1517248135467-4c7edcad34c4), [Italian](https://images.unsplash.com/photo-1579751626657-72bc17010498), [South Asian](https://images.unsplash.com/photo-1546833999-b9f581a1996d), [steak](https://images.unsplash.com/photo-1558030006-450675393462), [noodles](https://images.unsplash.com/photo-1569718212165-3a8278d5f624), [café](https://images.unsplash.com/photo-1521017432531-fbd92d768814), [seafood](https://images.unsplash.com/photo-1510130387422-82bed34b37e9)

## Card and dining artwork

My Cards and bank offers use original, labeled illustrations. The PNGs live in `public/card-art`. Run `npm run artwork:cards` after adding a card product. Some products include links to the issuer site to view the official design.

Restaurant and brand offer photos use credited archives when available and labeled illustrative photos elsewhere. [Photo credits and licenses](public/karachi-photos/README.md)
