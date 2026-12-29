---
title: "Maintenance backlog: flaky live sweep, area-aware card taps, Dependabot alerts"
type: plan
status: "OPEN — row 3 shipped (#386); rows 1 and 2 done and confirmed live; only row 4 is left, waiting on an upstream release (opened 2026-11-17)"
refs:
  - docs/plans/026-design-parity-completion.md (last closed arc)
  - "qte77 estate maintenance sweep, 2026-11-17: tiers open issues, alerts and TODOs by value and effort; this repo's rows above the cut are listed here"
---

# Plan 027 — Maintenance backlog

## Handoff (read this first)

**Status (2026-12-29):** rows 1, 2 and 3 are done. Only row 4 is open, and it waits on an upstream release.
It covers the open items in this repo that the sweep ranked high value and low to medium effort, each checked live on
2026-11-17. Lower-value open issues (#8, #161, #168, #185, #241, #305, #351, #352, #365) are not part of this arc and
stay in GitHub Issues.

**What's next, in order:**

Rows 1-3 are done; see the table.

4. **Row 4 (#150)** waits on an upstream release; check it when touching ESLint config, no action otherwise.

**The loop:** one row per branch and PR, one worktree at a time. Before pushing, run `make test` and the same lint,
type and bundle checks CI runs (see [AGENTS.md](../../AGENTS.md) and `.github/workflows/`). Strike the row in the same PR that ships it. Merge once CI is green
and the owner has given the go-ahead for the session.

**Owner gates:** merges. No row needs a credential, data access or spend decision.

**Watch-outs:**

- Rows 1-3 need `npm ci` (UI and worker) and, for row 1's local repro, the e2e browser. Check free disk first.
- The UI bundle is close to its 160,000 B gzip JS budget (`ui/scripts/check-bundle-size.mjs`; see #365). Row 2 must
  keep that check green.
- The live sweep posts to #337 on every failing scheduled run. A green run does not close it.

## Source map

| Row | Files and refs |
|---|---|
| ~~1~~ | ~~Find and fix the intermittent live-sweep failure~~ — [#337](https://github.com/qte77/ldnmxx-hack/issues/337), closed. The sweep read the page before the result was ready (#389), and later ran too fast (#413) | broken monitoring / M | done | 37 of 37 scheduled runs green since #413, checked 2026-12-29. The later alert, [#398](https://github.com/qte77/ldnmxx-hack/issues/398), is ready for the owner to close |
| ~~2~~ | ~~Card and chip taps answer for the saved area~~ — [#353](https://github.com/qte77/ldnmxx-hack/issues/353), closed; shipped in #390. Not included: a postcode-level area, which waits for #351 | correctness / M | done | The scheduled live sweep passes the 2-taps-and-1-field check for Camden on desktop and mobile |
| 3 | `ui/package-lock.json`, `worker/package-lock.json` (minimatch); Dependabot alerts 96 and 97 (medium). |
| 4 | Issue [#150](https://github.com/qte77/ldnmxx-hack/issues/150); `ui/package.json` (ESLint 10). |

## Decisions (with defaults)

- **Row 2, area chip layout.** #353 says the chip's layout comes from the design work in #351, which is not in this
  arc. Default: ship the behaviour first (card and chip taps use the saved area; the canned example is used and labelled
  as an example only when no area is set) using existing components and tokens, and add the e2e budget assertion.
  The in-place area chip follows when #351's design lands.
- **Row 1, closing #337.** Default: once the cause is fixed (or shown to be a deploy-settling or network flake with a
  retry added), comment the evidence and leave the close to the owner.

## Remaining work

| # | Item | Value / effort | Gate | Done when |
|---|---|---|---|---|
| 1 | Find and fix the intermittent live-sweep failure (a corpus flow did not render on desktop) — [#337](https://github.com/qte77/ldnmxx-hack/issues/337). Cause (2026-11-21): the no-match flow's result was still running when `run_typed_flow`'s fixed 8 s sleep ended (screenshots show "Stop"); fix: wait for the markers up to 30 s and log time to render | broken monitoring / M | data (8 scheduled runs) | Cause stated in #337 with evidence; fix or bounded retry merged; next 8 scheduled runs green |
| 2 | ~~Card and chip taps answer for the saved area — [#353](https://github.com/qte77/ldnmxx-hack/issues/353)~~ code shipped in #390: `ui/src/screens/areaAsk.ts` turns a card or chip example's "near <postcode>" into "near <area>"; Home has the shared area select (`ui/src/AreaSelect.tsx`, same stored value as Settings); `tests/e2e/ui_sweep.py` `first_personal_answer` asserts 2 taps + 1 field. #351's area chip replaces the select later. Deferred: #353 also asked for a postcode-level area; this ships boroughs only (the Settings list), and a postcode area waits for #351's chip. Open: verify live after the deploy | correctness / M | owner (deploy) | ~~e2e asserts the 2-taps-1-field path~~; ~~bundle check green~~; with an area set, a card tap returns results for that area (verified live, after the deploy), then close #353 |
| ~~3~~ | ~~Clear the minimatch Dependabot alerts (96, 97) in `ui/` and `worker/`~~ shipped in #386 (2026-11-21); both alerts fixed | security / S | done | Lockfiles updated, CI green, both alerts closed |
| 4 | Adopt `eslint-plugin-jsx-a11y` once it supports ESLint 10 — [#150](https://github.com/qte77/ldnmxx-hack/issues/150) | hygiene / S | data (upstream release) | A jsx-a11y release declares ESLint 10 support; plugin enabled with the UI lint green |
