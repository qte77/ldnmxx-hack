---
title: "Plan 028 — council tax support: a guide for 33 boroughs and an independent answer key"
type: plan
updated: 2026-12-29
status: "OPEN — guide and answer-key trial accepted 2026-12-29; no code yet"
refs:
  - docs/plans/011-benefits-copilot-wayfinder.md (the wayfinder boundary this plan depends on)
  - docs/adr/0001-general-workflow-engine.md
  - "https://github.com/TheAxiomFoundation/rulespec-uk (read at 6e6647d, 2026-12-29)"
---

# Plan 028 — Council tax support

## Handoff (read this first)

**Status:** assessed 2026-12-29. Nothing is built.

**Verdict:** build the guide (part A). Run the answer key (part B) as a small trial first, because published
worked examples are rare. We do not encode councils; that work belongs to rulespec-uk.

**Next step:** slices 1 and 2. Enter plan mode before writing code.

## What the check found

Everything here was read on 2026-12-29 unless it says otherwise.

| Topic | Finding |
|---|---|
| Upstream | `main` is still at `6e6647d`. 296 councils listed, 100 encoded, 35 of those on temporary waivers. |
| London | 9 of the 33 boroughs are encoded: Ealing, Harrow, Hillingdon, Kensington and Chelsea, Kingston, Merton, Newham, Redbridge, Westminster. Harrow, Kingston, Merton and Newham are on waivers. |
| Scheme links | 32 of 33 boroughs have one (Camden has none). Judged by link and upstream status, 13 of the 32 do not lead to a 2026-27 scheme text: City of London, Barnet, Bexley, Brent, Bromley, Croydon, Greenwich, Hackney, Havering, Lewisham, Southwark, Tower Hamlets, Wandsworth. They are older schemes, summaries, budget reports or general pages. Lambeth is not counted: upstream marks it summary-only, but its link names the 2026-27 scheme. No linked document was opened for this count. |
| Site access | 24 of 33 borough sites load with a plain fetch, including the three pilots. Not loaded: Barking and Dagenham, Barnet, Camden, Enfield, Greenwich, Hammersmith and Fulham, Haringey (a 503, may be temporary), Hillingdon (redirects to another host, not followed), Lambeth. |
| Claim pages | A quick probe found a likely claim page for 11 boroughs, Ealing included. None is verified yet. |
| Worked examples | The scheme texts of Ealing, Merton and Newham contain none (keyword search over the full text of all three). Redbridge's public summary has two: one working-age, one pension-age. Ealing's website lists an example page, but its content did not load. |
| Overlap | Upstream's `axiom-oracles` has a council tax suite with eight cases, three of them English working-age ones. None of the eight has a recorded answer yet. Its notes say entitledto's terms bar systematic collection without written consent; we could not load those terms to confirm. |
| Calculators | Ealing links to a third-party calculator, whose terms we could not find. Treat council calculators as not usable until their terms are read. |

**What the Redbridge examples show.** The working-age one gives £30.00 a week of eligible council tax, less £10.59 for
a non-dependant, which leaves £19.41. The encoded deduction and formula agree when read by hand. The rules engine was
not run. It leaves out the full council tax bill
and the support level, which the encoded rules need, so it may count as "not testable" below. The pension-age one
(£35.60, less £5.60, less £6.00, leaves £24.00) follows the national rules, so it tests little about Redbridge's own scheme.

## Part A — the guide

One record per borough in `data/council-tax/boroughs.json`, shown by a new `sort-my-council-tax-support`
workflow in the Worker. The catalogue's `sort-my-council-tax-band` is a different idea (checking a home's band).

- It is a lookup by borough name, not a nearest-N search, so it needs its own render mode and module, as
  `worker/src/scam/` did. No model call, no D1 table: 33 rows ship with the Worker.
- Borough content stays out of the UI bundle, which was 158,426 B of its 160,000 B limit on 2026-11-14 (#365).
- Each record holds: borough, scheme year, what the scheme looks at (our own words), source link with paragraph or page,
  claim link, date checked, and a source state (`current`, `older scheme`, `summary only`, `not found`).
- The answer never gives a verdict or an amount and never asks about income. Every result carries a short note that
  pension-age rules are national.
- From 1 April 2027 a record for 2026-27 shows "this scheme may have changed" until it is checked again.

**A claim link is verified when** the page opens, sits on the council's own site, names council tax
support or reduction, and says how to apply. A second person or agent confirms it, and the date is stored. For sites
that do not load with a plain fetch, use polyfetch (owner decision 3). A link it cannot load is recorded as `not checked`,
a claim-link status separate from the source states below.

## Part B — the answer key

Three kinds of evidence, never mixed in a report:

1. **Council example:** a worked example the council published. The only kind that counts as independent.
2. **Council calculator:** only where the terms allow it, or with written permission.
3. **Second reading:** an agent who has not seen the encoded rules works out an answer from the scheme text. Useful for
   finding errors, but reported as "our reading". The council still counts as "no independent example".

Rules for a run:

- Collectors record the source, page, year and every printed figure, and do not open the encoded rules. Checkers do not
  change the collected answers. The session that wrote this plan has seen both sides, so it does neither job.
- Pin the engine and rulespec-uk commits. Fix the week/day/year conversion and the rounding tolerance before the run.
- An example that leaves out an input the rules need is "not testable", not a match.
- Each mismatch is classed as their rule, our reading, or ambiguous text. For councils on a waiver, note the waiver.

Files live in a self-contained `answer-key/` folder, apart from the app. Nothing is sent upstream without the owner's yes.

## Work, in order

| # | Slice | Gate | Done when |
|---|---|---|---|
| 1 | Guide for Ealing, Merton and Newham | agent | Tests written first; three claim links verified; no-verdict wording checked by a test; accessibility check passes |
| 2 | Answer-key trial: Redbridge, Ealing's example page, then a search across the other seven encoded London boroughs | agent | Each example found is run through the engine or marked "not testable" with the reason; the number of usable examples is known, even if it is zero |
| 3 | Decision on part B | owner | Owner continues, narrows or stops it, based on the count from slice 2 |
| 4 | Guide for the other 30 boroughs | agent | 33 of 33 claim links verified; every record has a source state. If any link stays `not checked`, the slice stays open and the owner decides |
| 5 | Answer key for the other encoded councils (only if slice 3 says yes) | owner: slice 3; then agent | Every one of the 100 has examples or "no independent example"; every mismatch is classed |

Slices 1 and 2 are independent of each other. Schemes are reset each 1 April, so every record needs a new check after
1 April 2027.

## Quality gates

- **Tests first** for the record validator, the borough lookup, the stale-year rule and the comparison code. The page
  itself is covered by the existing live sweep plus one new flow.
- Strict types, lint and the security checks already in CI apply unchanged. Every link must use `https`
  and a host on a list of the 33 councils' own sites, so a wrong record cannot send someone elsewhere.
- With slice 1, update: CHANGELOG, README, `docs/architecture.md`, `docs/usecase-workflows.md`, `docs/UserStory.md`,
  `usecases/README.md`, `data/sources.json` and `data/usecase-catalog.json`. No new environment variable is planned.

## Owner decisions (2026-12-29)

1. **Plan 011's boundary:** accepted for this feature: wayfinder, not adjudicator.
2. **Part B:** small trial first (slice 2), then decide using the count.
3. **Blocked sites:** "use polyfetch for blocked sites". This covers the nine sites listed above.
4. **Still open:** asking calculator providers for written consent. Not needed for slices 1 and 2; until then, no
   calculator is used.

## Risks

- **Part B may yield very little.** That is why slice 2 comes before any larger commitment.
- **A wrong or dead claim link costs a resident money.** Hence the second check and the stored date.
- **Online forms go down.** On 2026-12-29 Newham and Tower Hamlets both showed forms as unavailable. Link to the
  council's page, not to the form behind it.
