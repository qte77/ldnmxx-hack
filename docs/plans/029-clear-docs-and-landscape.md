---
title: "Plan 029 — clear docs and a public London data landscape"
type: plan
updated: 2026-12-30
status: "DONE — slices 1-5 shipped 2026-12-30"
refs:
  - docs/architecture.md
  - docs/deploy-cloudflare.md
  - data/sources.json
  - data/usecase-catalog.json
---

# Plan 029 — clear docs and a public London data landscape

## Status

**Goal:** each public surface serves one audience, states each fact once, and matches the code.

**Done:** slice 1 (#423), slice 2 (#425), slice 3 (#427), slice 4 (#428, live) and slice 5 (the data
refresh). The site text goes live with the next site deploy.

**Next step:** none planned. Not reached in the refresh: the NHS service directory and the UK-AIR sensor service, which
blocked or timed out. Their entries keep the July date, as do the use cases Sort My Say and
Sort My Warm Hours, which were not rechecked.

## Owner decisions (2026-12-29)

1. **The landscape** on GitHub Pages is "Sources and use cases": a searchable page built from `data/sources.json` and
   `data/usecase-catalog.json`, showing licences, gaps and last-checked dates.
2. **Docs cleanup:** start now. App behaviour and the homepage design stay unchanged.
3. **Old plans:** redact operator commands only; leave the rest of each plan as it is.
4. **Data refresh (slice 5):** recheck all sources and use case statuses at the official sites and add licences where
   the terms are public. Companies House and planning.data.gov.uk stay `conditional`.

## Who each surface is for

| Surface | Audience | Job |
|---|---|---|
| sortmy.london | Londoners | Get to the official source |
| `README.md` | Builders | Understand, run and extend the code |
| GitHub Pages | Builders and researchers | See which London data exists and what could be built with it |
| `AGENTS.md` | Coding agents | Working rules |
| `docs/` | Contributors | One owner document per topic |

## Slices

| # | Slice | Gate | Done when |
|---|---|---|---|
| 1 | Core docs: README, `AGENTS.md`, architecture, user stories, workflows, glossary | agent | No hackathon framing, machine paths or shipped features marked as planned; every claim checked against the code |
| 2 | Old plans: redact operator commands | agent | A search for the banned commands finds none in `docs/`; no other plan text changed |
| 3 | Site text: `llms.txt`, `index.md`, agent-skills index | agent | Founder's Copilot is described the same way as in the README and the code |
| 4 | Landscape page on GitHub Pages | agent; strongest-tier review for the workflow | Tests written first; the page is live, needs no outside scripts or fonts, and shows each entry's last-checked date |
| 5 | Refresh the landscape data | agent | Sources and use case statuses checked again and dated |

## Out of scope

- The homepage headline, positioning and category wording: issue #352, which depends on the design work in #351.
- New screenshots. The old ones predate the redesign, so the README no longer shows them.
- Git history. Removing text from current files does not remove it from earlier commits.

## Risks

- **Two sites could confuse visitors.** The landscape page links to sortmy.london at the top as the service for Londoners.
- **Dated data could look current.** Most entries were last checked in July 2026, so the page shows the date per entry.
- **Pages needs `pages: write` and `id-token: write`.** Only the deploy job gets them, and only on main.
