# Beijing Roommate Rent Finder

Beijing-only roommate rental recommendation tool built with Next.js, SQLite, Playwright, and Amap Web Service APIs.

## What It Does

- manages Beijing crawl seed URLs for Lianjia rental list pages
- runs low-frequency browser-assisted crawl runs with HTML artifact retention
- resolves communities and commute destinations through Amap
- scores communities against shared rent limits and per-resident commute constraints
- returns explainable top 5 communities with source links and coverage metadata

## Quick Start

1. Install dependencies:

```bash
npm install
```

2. Copy env values:

```bash
cp .env.example .env.local
```

3. Start the web app:

```bash
npm run dev
```

4. In another terminal, start the worker:

```bash
npm run worker
```

## Environment

- `APP_MODE`: `DEMO` for built-in sample data, `LIVE` for real Amap + Lianjia behavior
- `AMAP_KEY`: required for route planning, place search, and geocoding
- `DATABASE_PATH`: SQLite file path, defaults to `./data/app.sqlite`
- `ARTIFACTS_DIR`: where crawl HTML snapshots are stored
- `LIANJIA_STORAGE_STATE_PATH`: optional Playwright storage state JSON used after manual verification
- `DEFAULT_COMMUTE_TIME`: default departure time for analysis requests, `08:30`
- `CRAWL_PAGE_LIMIT`: polite page cap per crawl source
- `DETAIL_FETCH_LIMIT_PER_SOURCE`: polite detail-page cap per source

## Notes

- The default local setup can run in `DEMO` mode without external credentials.
- Lianjia may present CAPTCHA challenges. When detected, the crawl run is moved to `MANUAL_VERIFICATION_REQUIRED`.
- Recommendations are only produced from the latest successful Beijing crawl run.
- The app stores raw route JSON and crawl coverage metadata so recommendations remain auditable.
