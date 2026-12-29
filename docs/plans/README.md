# Plans

Index of build/arc plans (newest first). **Start at the resume point below.**

## Resume point

Start at the newest plan file in `docs/plans/`. Each plan opens with its own status section: what
shipped, what's next, owner-gates, commands, and watch-outs. There is no separate handoff file — one
file per arc.

## Index

| # | Plan | State |
|---|---|---|
| 029 | [Clear docs and a public London data landscape](029-clear-docs-and-landscape.md) | open — docs cleanup and landscape page shipped; the data refresh waits for the owner |
| 028 | [Council tax support guide](028-council-tax-support-guide.md) | open — guide for 33 boroughs accepted, not started; answer-key trial found 12 examples, 3 for an adopted 2026-27 scheme, none complete |
| 027 | [Maintenance backlog](027-maintenance-backlog.md) | open — rows 1-3 done; row 4 (jsx-a11y) waits on an upstream release |
| 026 | [Design parity completion](026-design-parity-completion.md) | closed — shipped + deployed (v2.1.0) |
| 025 | [Agent-native MCP surface](025-agent-native-mcp-surface.md) | closed — shipped + deployed (v2.1.0) |
| 024 | [App shell redesign](024-app-shell-redesign.md) | closed — shipped + deployed (v2.0.0) |
| 023 | [Placeholder dates](023-placeholder-dates.md) | closed — shipped |
| 022 | [Nearest-N depth](022-nearest-n-depth.md) | closed — shipped + deployed |
| 021 | [Value-proposition fold](021-value-prop-fold.md) | closed — shipped + deployed; live sweep PASS |
| 020 | [UX overhaul](020-ux-overhaul.md) | closed — routing · place-names · examples · visual/a11y |
| 019 | [Backlog clear](019-backlog-clear.md) | closed — freshness watchdog |
| 018 | [Post-launch polish](018-polish-input-honesty.md) | closed |
| 017 | [One input, London-themed](017-single-input-london-theme.md) | closed — shipped + deployed; polish → 018 |
| 016 | [Keyless real data — pipeline + 3 real corpora](016-keyless-real-data.md) | closed — P0–P5 shipped |
| 015 | [Civic usecase expansion + real data](015-civic-usecase-expansion.md) | closed (≈90%; remainder → 016) |
| 014 | [Civic landing + strictness + perf](014-civic-landing-strictness-perf.md) | superseded |
| 013 | [UI pivot + security + brand + e2e](013-ui-pivot-security-brand-e2e.md) | superseded |
| 012 | [CF deploy + Care](012-cf-deploy-and-care.md) | superseded |
| 011 | [Benefits-copilot: wayfinder MVP scope](011-benefits-copilot-wayfinder.md) | proposed — depends on plan 010 decision #1 |
| 010 | [Civic tool v1: findings + outlook](010-civic-tool-v1.md) | proposed — strategy + findings, not yet accepted |
| 008 | [PR-3: HUD status bar](008-hud-status-bar.md) | superseded |
| 007 | [Phase 2 model-driven pipeline (#18)](007-phase2-model-pipeline.md) | superseded |
| 005 | [Two-path model access (#37), incl. the shipped follow-up](005-two-path-model-access.md) | superseded |
| 004 | [Post-MVP priorities](004-post-mvp-priorities.md) | superseded |
| 002 | [Phase 1 first E2E, incl. Phase 1 done](002-phase1-first-e2e.md) | superseded |
| 001 | [Onboarding / build plan](001-build-plan.md) | superseded |

_Convention: each new arc adds ONE `docs/plans/NNNN-slug.md` file that opens with its own Handoff
section; there is no separate handoff file. (Plans 003 and 006's former standalone handoffs are folded
into plans 002 and 005 respectively, as historical sub-sections.)_

## Making an arc e2e-runnable (unattended-execution checklist)

Distilled from arc 016 — each item is a friction that cost real time when a plan omitted it. A plan
that carries all six runs hands-off with only the owner-gated merge go-ahead.

1. **Expected magnitudes per source in the source-map** — carry "expected ~N rows" for each data
   source so swap-gate floors are data-derived, not guessed (016 discovered them empirically).
2. **Recency-marker method as a done-when** — for any real-data swap, state that e2e markers are
   computed with the APP's own origin + metric (its geocoder, its distance fn), never an offline
   approximation. (016 hit a false FAIL from sample-coords markers 330 m off.)
3. **Explicit per-phase live-prove recipe** (checklist, not prose): deploy → hash-asserting MIME
   pre-flight (browser headers) → cron/job fire → poll the LAST target's completion stamp → sweep →
   commit the run-history line. Include the platform's on-demand trigger recipe (e.g. Workers:
   `--test-scheduled` is absent in `--remote`; fire via local dev + `remote = true` D1 binding).
4. **"Working tree freezes during a long fire"** — a `wrangler dev` fire holds the tree via its
   file-watch; PRE-STAGE every edit before firing, and run fires detached/backgrounded.
5. **Merge-gate line in the plan** — that merging needs ONE owner go-ahead per session. Name the
   gate, not the command: a bypass flag written into the plan reads as the procedure for everyone.
6. **Honest-FAIL budget** — keeping deploy-race / marker / data FAILs in the run history is EXPECTED
   (each fixed in a follow-up), not a defect to be hidden by a later session.
