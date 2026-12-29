# data/

- `demo/` — **synthetic, committed** sample opportunities/route data (Founder's Copilot + Sort My Route).
- `care/` — **synthetic, committed** Sort My Care fallback sample; the live site reads real data from D1.
- `wander/` — **synthetic, committed** Sort My Wander fallback sample; live data as above.
- `food-hygiene/` — **real, committed** Food Standards Agency rows (Open Government Licence); the Sort My Food Hygiene
  fallback sample; live data as above.
- `scam/` — **synthetic, committed** Sort My Scam Check dataset (fictional firms + FCA-register status).
- `real/` — scraped, **gitignored** (ToU-gated). Never commit scraped data.
- `sources.json` — vetted, machine-readable source catalog (feeds the usecase catalog below).
- `usecase-catalog.json` — the candidate-usecase backlog/idea layer (shipped ids live in `usecases/*.json`).

The last two files are published as the [sources and use cases page](https://qte77.github.io/ldnmxx-hack/) by
`landscape/build_site.py`. Internal notes in them stay off the page, but the files themselves are public.

The `care`/`wander`/`food-hygiene` corpus record shape is `worker/src/corpus/contract.ts` (`CorpusRecord extends Coords`)
— one shape for every nearest-N corpus workflow. Scam is a **match** shape, not nearest-N, so it has its
own `ScamRecord` (`worker/src/scam/registry.ts`) rather than fitting `CorpusRecord`.
