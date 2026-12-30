---
title: "Plan 028 — council tax support: a guide for 33 boroughs and an independent answer key"
type: plan
updated: 2026-12-29
status: "OPEN — answer-key examples collected and read by hand; guide not started; no code yet"
refs:
  - docs/plans/011-benefits-copilot-wayfinder.md (the wayfinder boundary this plan depends on)
  - docs/adr/0001-general-workflow-engine.md
  - "https://github.com/TheAxiomFoundation/rulespec-uk (read at 6e6647d, 2026-12-29)"
---

# Plan 028 — Council tax support

## Handoff (read this first)

**Status:** assessed 2026-12-29. The guide is not built. The answer-key trial (slice 2) is finished, compared by hand
only, and the owner stopped part B after it; see [Trial result](#trial-result-2026-12-29).

**Verdict:** build the guide (part A). The answer key (part B) ended with its trial, because published worked
examples are rare. We do not encode councils; that work belongs to rulespec-uk.

**Next step:** slice 1 (enter plan mode before writing code). The owner decided slice 3 on 2026-12-29: part B stops
here, so slice 5 is dropped.

## What the check found

Everything here was read on 2026-12-29 unless it says otherwise.

| Topic | Finding |
|---|---|
| Upstream | `main` is still at `6e6647d`. 296 councils listed, 100 encoded, 35 of those on temporary waivers. |
| London | 9 of the 33 boroughs are encoded: Ealing, Harrow, Hillingdon, Kensington and Chelsea, Kingston, Merton, Newham, Redbridge, Westminster. Harrow, Kingston, Merton and Newham are on waivers. |
| Scheme links | 32 of 33 boroughs have one (Camden has none). Judged by link and upstream status, 13 of the 32 do not lead to a 2026-27 scheme text: City of London, Barnet, Bexley, Brent, Bromley, Croydon, Greenwich, Hackney, Havering, Lewisham, Southwark, Tower Hamlets, Wandsworth. They are older schemes, summaries, budget reports or general pages. Lambeth is not counted: upstream marks it summary-only, but its link names the 2026-27 scheme. No linked document was opened for this count. |
| Site access | 24 of 33 borough sites load with a plain fetch, including the three pilots. Not loaded: Barking and Dagenham, Barnet, Camden, Enfield, Greenwich, Hammersmith and Fulham, Haringey (a 503, may be temporary), Hillingdon (redirects to another host, not followed), Lambeth. |
| Claim pages | A quick probe found a likely claim page for 11 boroughs, Ealing included. None is verified yet. |
| Worked examples | The scheme texts of Ealing, Merton and Newham contain none (keyword search over the full text of all three). Redbridge's public summary has two: one working-age, one pension-age. Ealing's website has one more (see the trial result below). |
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

### Trial result (2026-12-29)

One agent collected the examples without seeing the encoded rules. A second agent checked every figure against the
original pages and compared them with rulespec-uk at `6e6647d`. **The rules engine was not run** (it needs a Rust
toolchain), so every match below is a reading by hand.

**Count:** 12 published examples from 4 of the 9 encoded London boroughs. Three are for an adopted 2026-27 scheme. None
gives every input the rules need, so none tests a whole award. "Match" below covers only the part named in that row;
under the rules above, no example counts as a match for a council's whole scheme.

| Council | Examples | What could be compared | Outcome |
|---|---|---|---|
| [Ealing](https://www.ealing.gov.uk/info/201355/housing_benefit_and_council_tax_reduction/2121/council_tax_reduction_scheme/3) | 1, adopted | Every printed step: 50% rate, £8.35 deduction, £16.71 a week | Match |
| [Redbridge](https://www.redbridge.gov.uk/media/gleawsfi/council-tax-reduction-scheme-2026-2027-on-redbridge-web-page.pdf), working age | 1, adopted | The subtraction, and that £10.59 is an encoded deduction | Match |
| Redbridge, pension age (same document) | 1, adopted | 20% taper and subtraction, under the national rules, which are on a waiver | Match, but see below |
| [Merton](https://www.merton.gov.uk/council-tax-benefits-and-housing/benefits/council-tax-support/calculating-council-tax-support) | 1, year not stated | 20% taper and subtraction. Merton's rules are on a waiver | Match; not evidence for 2026-27 |
| [Kensington and Chelsea](https://consult.rbkc.gov.uk/resources/council-tax-reduction-scheme/consult_view) | 8, consultation options | The 90% support rate, in the four examples for the option adopted later | Rate matches; not evidence for the adopted scheme |
| Harrow, Hillingdon, Kingston, Newham, Westminster | 0 | Nothing | No independent example in the documents we could open |

- **Redbridge's pension-age example** deducts £5.60, but the deduction table in the same document has £5.20 and no £5.60.
  The example may be out of date. It does not show an error in the encoded rules.
- **Ealing's example** calls its first step 2025/2026, although it is for 2026-27.
- **Did not load:** some committee papers of Ealing, Kingston and Westminster, and one Newham budget appendix.
  Some web pages and consultation documents returned "not found", including Hillingdon's and Ealing's. They could hold
  more examples.

**Reading of the result:** published examples are too few and too incomplete to check whole awards. The owner
stopped part B here on 2026-12-29 (slice 3); the effort goes into the guide.

## Work, in order

| # | Slice | Gate | Done when |
|---|---|---|---|
| 1 | Guide for Ealing, Merton and Newham | agent | Tests written first; three claim links verified; no-verdict wording checked by a test; accessibility check passes |
| 2 | Answer-key trial: Redbridge, Ealing's example page, then a search across the other seven encoded London boroughs | agent | Each example found is run through the engine or marked "not testable" with the reason; the number of usable examples is known, even if it is zero |
| 3 | Decision on part B | owner | Done 2026-12-29: stopped, the effort goes into the guide |
| 4 | Guide for the other 30 boroughs | agent | 33 of 33 claim links verified; every record has a source state. If any link stays `not checked`, the slice stays open and the owner decides |
| 5 | Dropped by slice 3: answer key for the other encoded councils | none | Every one of the 100 has examples or "no independent example"; every mismatch is classed |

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
