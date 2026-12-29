---
title: "Plan 019 — backlog clear: gazetteer widen · ops watchdog · deps · gated (TRUD/ESLint10) · Track A scope"
type: plan
status: "CLOSED — #199 freshness watchdog shipped (CHANGELOG) + #168 deps assessed; #185/#161/#8 remained owner-gated/deferred per this plan's own constraint section (short state per docs/plans/README.md index: 'closed — freshness watchdog')"
refs: ["#185 (gazetteer ONSPD widen)", "#199 (freshness watchdog)", "#168 (deps)", "#150 (jsx-a11y/ESLint10)", "#161 (real Care via ODS/TRUD)", "#8 (Track A Open311)", "ADR 0002 (read-through store / redistribute_ok)"]
---

> **Closed plan, kept as a record.** Commands in it are one machine's history, not procedure; for current steps see the repo's CONTRIBUTING and the newest plan.

# Plan 019 — backlog clear

## Handoff (read this first)

**Originally handoff 019 — "backlog clear. #199 SHIPPED credential-free (watchdog #245 + public
/api/freshness endpoint #247 + curl-rework PR B) + #168 assessed (no change). OWNER CONSTRAINT
(2026-07-25): no live external fetch → #185/#161/#8 blocked. #185 = owner picked A (needs the ONSPD
file). Remaining gate: dispatch deploy.yml to activate the endpoint (no new secret)." (updated
2026-07-25).**

### Onboarding — the 30-second picture

Arc 018 shipped v1.9.0 (released + deployed + live-verified). Arc 019 clears the remaining backlog.
**READ this plan's "⚠ CONSTRAINT + OPEN DECISION" section FIRST.** Owner (2026-07-25): "no fetching
data live from other sources as of now" → the three DATA items are blocked: **#185** (ONSPD), **#161**
(TRUD), **#8** (Open311) all need an external fetch. The repo is the SSOT; work e2e-unattended with
the loop below.

**Progress (2026-07-25 session), condensed:** **#199 SHIPPED, credential-free** — watchdog merged in #245
(`cf4d22e`); then, rather than gate it on a CF token (which turned out to be a
*production-Environment* secret invisible to non-environment jobs), added a public read-only
`GET /api/freshness` endpoint (#247) and reworked the watchdog (PR B) to `curl` it with **zero
credentials**. Evaluate logic verified offline against both shapes. LIVE run needs only a Worker
**deploy** (see owner gates — no new secret). **#168 assessed** — `sharp` override + TS 7 + zod 4 all
still correctly held for re-verified upstream reasons; no change (details on the issue). **#185:**
owner picked **option A** (one-time committed ONSPD import) — still needs the owner to provide the
ONSPD file (no live fetch). **#161/#8/#150** unchanged (owner-gated / blocked). **So Phase A
agent-runnable work is complete; the rest is owner-gated.** (See this plan's own "Session note"
below for the full technical narrative.)

### Queue (details + source map below in this plan)

- **P1 #185 gazetteer widen** (A, agent — **owner picked option A**) — ingest full-London ONSPD (OGL, has
  coords). Under the no-live-fetch constraint, option A = the owner provides the ONSPD file once; then
  `ingest/parsers.py` `parse_onspd` (RED-first) + `ingest/seed.py` `fetch_onspd`/one-time loader; raise
  `FLOORS["postcodes"]`; add to `data/sources.json`. Verify a previously-failing postcode resolves live.
  **BLOCKED until the owner hands over the ONSPD file.**
- **P2 #199 freshness watchdog** — ☑ **DONE (#245, `cf4d22e`).** `.github/workflows/freshness-watchdog.yml`
  mirrors `tier3-monitor.yml` + `d1-verify.yml`; alerts if `corpus_meta.ingested_at` > 48h stale; logic
  verified offline. **LIVE run gated on the CF CI secret (owner gate #3 below) — same gate as `d1-verify`.**
- **P3 #168 deps** — ☑ **`sharp` override DROPPED (2026-10-25)** — miniflare now pins sharp 0.35.4
  itself, so `worker/package.json` `overrides` is gone (lockfile unchanged). TS 7 + zod 4 still held,
  re-verified 2026-10-25 (typescript-eslint 8.72.0 peer `typescript <6.1.0`; @a2ui/react 0.14.0 peer
  `zod ^3.25.76`). #168 kept open as the upstream watch for those two.
- **P4 #161 real Care (ODS/TRUD)** (B, OWNER GATE = a TRUD account) — build the ODS ingest DORMANT behind
  the credential; `care`'s `d1View` already exists. Activates when the secret lands.
- **P5 #150 jsx-a11y** (BLOCKED upstream) — watch; adopt when eslint-plugin-jsx-a11y supports ESLint 10.
- **P6 #8 Track A Open311** (SCOPE CALL) — a real feature (a WRITE `file_report` cuts against ADR-0002's
  fetch-free store). Decide-by-default: a minimal READ-only slice (nearby open reports) OR spin its own arc.

### Owner gates (batch into one sitting)

1. **TRUD account + secret** for #161 (P4). 2. **#8 scope decision** (read-only slice vs own arc).
3. **Deploy the `/api/freshness` endpoint (2026-07-25):** the CF deploy credential is NOT provisioned to
   GitHub Actions (`deploy.yml` is dormant per 017-P1) and the devcontainer has no CF creds, so this is an
   owner action: EITHER provision `CLOUDFLARE_API_TOKEN` as an Actions secret + dispatch `deploy.yml`
   (production Environment approval), OR `make deploy` from a machine that has the token. Activates the
   shipped endpoint (#247) so the credential-free watchdog (PR B, held as a draft) goes live — then mark PR
   B ready, merge, and dispatch the watchdog to verify. The watchdog itself needs **no** Cloudflare token.
   (`d1-verify` still wants its own token, but only `D1 Read`, dispatch-only — not blocking.)
   4. **#185 ONSPD file** — owner picked option A;
   hand over the ONSPD download once so the one-time committed import can be built.

### The loop (per phase / PR)

branch per topic → strict module-TDD (RED first for pure fns/parsers; glue/CI/CSS → e2e/dispatch) → gates
→ push → PR → CI green → squash-merge (owner-authorised), deleting the branch → `git switch main && git pull`
→ per data/deploy phase: `make deploy` → dispatch `tier3-monitor.yml` → confirm green (+ screenshots if UI).

### Commands (creds present: root `.env` token-only; account_id in `wrangler.toml`)

- Gates: `npm --prefix worker run lint|typecheck` · `npm --prefix worker test -- --run` · `npm --prefix ui run lint|typecheck|build|size` · `npm --prefix ui test -- --run` · `uvx ruff@0.15.22 check` · `uvx pytest -q ingest`. Markdownlint (CI form): `rtk proxy npx --yes markdownlint-cli2 "<file.md>"` (pass explicit files; the `**/*.md` glob lints node_modules locally).
- Ingest dry-run: `python ingest/seed.py --out /tmp/dist` (stdlib-only). Publish is CI-only (`ingest.yml`, `workflow_dispatch`) → the 04:47 Worker cron swaps D1 from the `corpus-data` release.
- D1: source `.env`; `cd worker`; `./node_modules/.bin/wrangler d1 execute DB --remote --config wrangler.toml --json --command "SELECT COUNT(*) FROM postcodes"`. Migrations: `… d1 migrations apply DB --remote --config wrangler.toml`.
- Deploy: `make deploy`. Sweep (local patchright OOMs → CI): `gh workflow run tier3-monitor.yml`, `gh run watch <id> --exit-status --compact`, `gh run download <id> --name tier3-results --dir <dir>`.

### Watch-outs (env quirks — carried from 018, do NOT relearn)

- **Merging past branch protection is classifier-gated** — needs a settings.local.json allow-rule or live approval; the owner has authorised it for squash merges (never touch GitHub rulesets). If auto-blocked, surface to owner.
- **Bash filter denies** `grep`/`ls`/`head`/`tail`/`find`-into-node_modules/`curl`-external and many compound `;`|pipe commands → use `git grep`, `python3` to list dirs, redirect to a log + `Read` a slice, single-purpose commands. Emoji/`×`/unicode in a command trips the filter → commit via `-F <file>`.
- **`npx` is hook-rewritten to `npm`** → use `rtk proxy npx …`. **markdownlint MD004**: never let a WRAPPED line start with `+`/`-`/`*`.
- **`release.yml` auto-creates the GH release on tag push** — edit its notes, don't re-create.
- **exactOptionalPropertyTypes** both tsconfigs; **cyclomatic complexity ≤12/function** (extract a helper/subcomponent).
- ONSPD (#185): BNG-only columns → reuse `parsers.py` `bng_to_wgs84`; drop terminated (`doterm`) + NI/BT (licence). Postcode lookup is a PK exact match, so 10^5 rows is no hot-path perf concern.
- Data honesty: labels/glyph/officialLink/attribution live in reviewed TS, never in ingested data. Store only `redistribute_ok` sources (ADR 0002).

### Conventions (hard)

Conventional Commits · noreply (`qte77` / `93844790+qte77@users.noreply.github.com`) · signing as set by the owner ·
git/gh credentials as set by the owner · owner-authorised squash on green (never modify rulesets) · prune.

## Context (why)

Arc 018 (v1.9.0) shipped all its polish; the six remaining issues are unrelated backlog. Owner asked to
fold ALL into one arc. Honest sequencing per the Phase A/B/C shape: front-load every agent-runnable item
(A), pre-stage the two gated ones (B — a TRUD account, an upstream ESLint-10 release), and make a scope
call on the one real feature (#8). **Highest user-value item = #185** (today only ~6,656 postcodes are in
the D1 gazetteer, so most London postcodes resolve to "no data").

## Progress — queue (tick per merged PR)

| # | Item | Phase | Status |
|---|---|---|---|
| P1 | **#185 gazetteer widen** — full-London ONSPD postcode units | A (agent) | ☐ owner picked **A**; needs the ONSPD file from owner (no live fetch) |
| P2 | **#199 freshness watchdog** — alert when the 04:47 ingest cron goes stale | A (agent) | ☑ shipped #245 (`cf4d22e`) · logic verified offline · **live-gated on the CF CI secret** |
| P3 | **#168 deps** — drop `sharp` override; assess TS 7 + zod 4 | A (agent chore) | ☑ `sharp` override dropped 2026-10-25; TS 7 + zod 4 still held (re-verified 2026-10-25) |
| P4 | **#161 real Care corpus (NHS ODS/TRUD)** — build DORMANT behind the TRUD credential | B (owner-gated) | ☐ owner gate: TRUD account |
| P5 | **#150 jsx-a11y** — adopt once eslint-plugin-jsx-a11y supports ESLint 10 | BLOCKED (upstream) | ☐ watch |
| P6 | **#8 Open311 read-only slice** — DEFERRED: needs a live fetch to council/FixMyStreet endpoints ("no live to others for now") | deferred | ☐ |

### Session note (2026-07-25) — #199 shipped credential-free; #168 assessed

**#199 watchdog merged (#245).** Its D1-read design first hit a gate: `CLOUDFLARE_API_TOKEN` is **not
provisioned to GitHub Actions at all** (`gh secret list` shows only `NPM_READ_TOKEN`; the 017-P1 plan to
add it as an Actions secret was never executed) — so `deploy.yml`, `d1-verify.yml` (broken since
2026-07-23) and the watchdog all fail at their credentials preflight. Owner chose (after an explicit
KISS/DRY/YAGNI challenge — do not re-litigate) to make the watchdog **credential-free**:

- **#247 (merged):** public read-only `GET /api/freshness` (`worker/src/freshness.ts`; RED-first pure
  builder + route; `no-store`) — exposes only corpus + ingest stamps + row counts.
- **PR B:** the watchdog now `curl`s that endpoint (no CF token, no `uses:` actions) + wording fix
  (Cloudflare **does** have a `D1 Read` scope; `d1-verify` needs only that, migrations need `D1 Edit`).

**Remaining gate = a Worker deploy of the endpoint** (owner action — the agent can't deploy: no CF creds
in the devcontainer, and dispatching `deploy.yml` is classifier-blocked). Either **provision
`CLOUDFLARE_API_TOKEN` as an Actions secret then dispatch `deploy.yml`** (production Environment approval),
or **`make deploy` from a machine that has the token**. Once the endpoint is live, mark PR B ready →
merge → dispatch the watchdog (default → green credential-free; `max_age_hours=0` → alert issue). The old
"the watchdog needs a CF secret" framing is **gone** — the watchdog now needs none. `d1-verify` still
wants its own token but only `D1 Read`, dispatch-only (not blocking). **#168** assessed: `sharp` override,
TS 7, and zod 4 all still held for valid, re-verified upstream reasons — no change.

## ⚠ CONSTRAINT + OPEN DECISION (owner, 2026-07-25) — READ FIRST

**Owner constraint: "we don't want to fetch data live from other sources as of now."** This BLOCKS all
three DATA items — each needs a live/one-off external fetch: **#185** (ONSPD from ONS), **#161** (NHS
TRUD), **#8** (Open311 councils). It does NOT tear down the existing daily cron (the current corpora stay
live) — it holds off ADDING new external fetching.

**Runnable NOW with no external fetch (do these):** **#199** freshness watchdog (reads only our own D1
`corpus_meta`) and **#168** deps (npm only). These override the queue's Phase-A row for #185.

**OPEN owner decision for #185 (pick BEFORE building it):**
- **A —** ONE-TIME committed ONSPD-London import: owner downloads ONSPD once (or hands over the file); we
  process + COMMIT the full-London gazetteer as static data and load it into D1 via a migration. NO
  recurring external fetch — same "committed reference data" pattern as the sample corpora, just complete.
  Coverage 6,656 → full London. **(recommended — delivers #185's value within the constraint.)**
- **B —** defer all three data items (#185/#161/#8) → arc 019 = **#199 + #168** only.
- **C —** rescope further (e.g. pause the existing cron too — owner to specify).

**#161 and #8 stay deferred** under this constraint regardless (both need external fetching). The
per-item source maps below still apply for when external fetching is back on the table.

## Phase A — agent-runnable now (do these first, in order)

### P1 · #185 gazetteer widen (highest value)
- **Why:** `ingest/seed.py:main()` builds `universe = {CQC postcodes} | {6-postcode seed set}` (~lines
  188–194) → the D1 `postcodes` table has only **6,656** rows, so most London postcodes miss. Widen it.
- **Approach (KISS):** ingest **ONSPD** (ONS Postcode Directory — every UK postcode WITH lat/long, **OGL**)
  from the ONS Open Geography Portal, **filter to London**, and build the gazetteer from it. ONSPD already
  carries coordinates → **no postcodes.io bulk geocode needed** for the widened set (fewer subrequests).
- **STEP 1 (research, do first):** confirm the current ONSPD download URL + file layout on the ONS Open
  Geography Portal (a zipped CSV; key columns: `pcds` postcode, `lat`/`long` or `oseast1m`/`osnrth1m` BNG,
  `oslaua` local-authority code, `doterm` = terminated-date null⇒live). Prefer the columns that give WGS84
  lat/long directly; if only BNG, reuse `parsers.py` `bng_to_wgs84`. Filter to London by `oslaua` ∈ the 33
  London borough codes (or fall back to `parsers.py` `_in_london(lat,lng)` / `GREATER_LONDON_BBOX`), and
  drop terminated postcodes (`doterm` non-null) + NI/BT (licence, mirror `parse_postcodes`).
- **Source map:**
  - `ingest/parsers.py` — add `parse_onspd(rows) -> [{postcode, lat, lng}]` (pure, **RED-first** in
    `ingest/tests/test_parsers.py` with a small captured-real fixture). Reuse `bng_to_wgs84` if BNG-only.
  - `ingest/seed.py` — add `fetch_onspd()` (mirror `fetch_greenspace`'s zip-download pattern with
    `fetch_bytes` and `zipfile`); in `main()` set `gazetteer` from ONSPD-London (keep `with_outcodes`), keep the CQC
    universe as a fallback for any CQC postcode not in ONSPD (rare). Raise `FLOORS["postcodes"]` from 1000
    to a realistic London floor (verify the real count first — London has ~O(10^5) live units).
  - `data/sources.json` — add ONSPD with `license: OGL`, `redistribute_ok: true`, `last_checked`.
  - `ingest/README.md` / CHANGELOG — document the new source.
- **Done-when:** ingest run publishes a `postcodes.json` with ~O(10^5) London rows (floor passes); the
  04:47 cron swaps it into D1; `SELECT COUNT(*) FROM postcodes` jumps from 6,656; a **previously-failing**
  central London postcode (pick one NOT in today's seed set) now resolves + renders LIVE; ADR-0002
  fetch-free hot path intact (postcode lookup is a PK exact match — no perf concern at 10^5 rows).

### P2 · #199 freshness watchdog
- **Why:** if the 04:47 ingest cron silently dies, D1 serves stale data invisibly.
- **Source map:** new `.github/workflows/freshness-watchdog.yml` — mirror `tier3-monitor.yml` (schedule +
  `workflow_dispatch`, `issues: write`) plus `d1-verify.yml`'s D1 read (needs the existing
  `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets). Query `SELECT corpus, ingested_at FROM corpus_meta`; if any
  `ingested_at` is older than ~48h, `gh issue create`/`comment` the alert (same open-or-update pattern as
  tier3-monitor's failure step). SHA-pin every action (repo policy). **Glue → verified by a dispatch run**,
  no unit test.
- **Done-when:** a dispatched run reports all corpora fresh (green); the stale branch is exercised (e.g.
  a temporary 0h threshold dispatch opens the alert issue, then revert).

### P3 · #168 deps
- **Source map:** `ui/package.json` + `worker/package.json` (check the `overrides`/`resolutions` for
  `sharp`; drop it, run `npm ci` + `npm audit --omit=dev --audit-level=high` — if still green, keep dropped).
  `.github/dependabot.yml` (the TS + zod ignores) — assess TS 7 + zod 4: bump when the ui/worker typecheck
  and tests pass, else keep the ignore and note why. **Done-when:** `sharp` override gone (or a one-line why-kept);
  TS7/zod4 either adopted (green) or an explicit deferral note; CI green.

## Phase B — owner-gated / blocked (pre-stage; activate on the gate)

### P4 · #161 real Care corpus (NHS ODS/TRUD) — needs a TRUD account (owner provisions)
- **Build-behind-gate:** write the ODS ingest DORMANT — `ingest/parsers.py` `parse_ods()` (RED-first over a
  captured TRUD sample), `ingest/seed.py` `fetch_ods()` behind an `ODS_TRUD_KEY` env/secret; the `care`
  corpus's `d1View` (`care_signposts`) already exists (ADR 0002) — ODS just fills `nhs_services` with real
  rows instead of the CQC-directory sample. `data/sources.json` ODS: `access: free-key`, verify
  `redistribute_ok` against the TRUD/ODS licence (NHS live Directory of Services is `redistribute_ok: no`
  — use the ODS **bulk** OGL equivalent per ADR 0002). **Owner gate:** provision a TRUD account + add the
  secret. **Done-when:** code + tests ready; activates when the credential lands (a swept live care query
  returns real ODS-backed rows).

### P5 · #150 jsx-a11y — BLOCKED upstream
- `eslint-plugin-jsx-a11y` does not yet support ESLint 10. **Action = watch**, not implement. Keep the
  issue open; adopt when upstream ships. No agent work possible now beyond a periodic upstream check.

## Phase C — deferred (owner decisions recorded)

### P6 · #8 Open311 — DEFERRED (owner: read-only slice preferred, but "no live to others for now")
- **Owner decisions (2026-07-25):** (1) scope = the READ-ONLY slice ("nearby OPEN civic reports near a
  postcode"), NOT the write/`file_report` feature — the write path is its own future arc + a live-write
  ADR + a positioning call (signpost→action). (2) But **no live third-party fetch for now** — and even the
  read-only slice needs a live GET to a council / FixMyStreet Open311 endpoint (unlike our other sources,
  which are bulk gov-data DOWNLOADS). A synthetic "fake reports" corpus would risk the product's honesty
  (real user, fabricated reports) — rejected. **So #8 is DEFERRED** until ready to go live to councils. Do
  NOT build it in arc 019.
- **Design captured for when unblocked (read-only slice — mirrors the food-hygiene 016-P4 register-only
  add, ZERO engine edits):** `ingest/parsers.py` `parse_open311(responses) -> [CorpusRecord]` (RED-first:
  service_request → `{id, name: summary, authority: <council>, why: "<status> · <category>", officialUrl:
  <report url>, lastUpdated: requested_datetime→ISO, lat, lng}`; filter `_in_london`); `ingest/seed.py`
  `fetch_open311` (keyless GeoReport-v2 `GET requests.json?status=open&…`, source TBD — FixMyStreet
  aggregator or a borough endpoint, licence → `data/sources.json`); `worker/migrations/000N_open311.sql`
  (raw table + corpus view, mirror `0004_food_hygiene.sql`); `usecases/sort-my-reports.json`
  (`render.mode:"corpus"`, keywords `["pothole","report","fault","graffiti","fly-tipping","street issue"]`,
  example, blurb, a `query_corpus` stage) registered in `worker/src/usecases.ts` + `shared/usecaseCatalog.ts`;
  `worker/src/corpus/registry.ts` new corpus (labels + glyph 🛠️ + `dateLabel` + `d1View`); a
  `tests/e2e/flows.json` flow.
- **When ready:** revisit the "live to others" stance (reports are semi-dynamic → a daily cron snapshot is
  honest per ADR-0002; NOT a real-time feed). The write half (`file_report` + ReportCard) stays its own arc.

## Reference blueprints (file:line — MIRROR these, do not re-explore)

Lines are approximate (they drift); the function/anchor names are exact. Verified this session.

**#199 watchdog — build by cloning two existing workflows:**
- `.github/workflows/tier3-monitor.yml` — copy the shape: `schedule` + `workflow_dispatch`,
  `permissions: {contents: read, issues: write}`, and the **alert-on-fail** step (`gh issue list --search
  "\"<title>\" in:title" --json number --jq '.[0].number // empty'` → if found `gh issue comment` else
  `gh issue create`). Actions SHA-pinned (repo policy: `allowed_actions=selected + sha_pinning_required`).
- `.github/workflows/d1-verify.yml` — copy the D1 read: `env: {CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID}`
  (repo secrets, present), `defaults.run.working-directory: worker`, `npm ci` then `./node_modules/.bin/
  wrangler d1 execute DB --remote --config wrangler.toml --command "$SQL" --json | tee /tmp/d1-result.json`.
  Freshness SQL: `SELECT corpus, ingested_at FROM corpus_meta`. In the step, compare each `ingested_at` to
  now−48h (bash `date`); fail + alert if any is stale.

**#185 gazetteer — mirror the existing ingest parser/fetcher patterns:**
- `ingest/parsers.py`: `parse_postcodes` (~L126, returns `[{postcode,lat,lng}]`, drops NI/BT + not-found)
  is the shape to copy for `parse_onspd`; `bng_to_wgs84` (~L29) if ONSPD carries BNG easting/northing not
  lat/long; `_in_london(lat,lng)` (~L151) + `GREATER_LONDON_BBOX` (~L21) for the London filter;
  `with_outcodes` (~L148, reuse as-is to append outcode centroids).
- `ingest/seed.py`: `fetch_greenspace` (~L104, the zip-download pattern `fetch_bytes(url)` →
  `zipfile.ZipFile(io.BytesIO(...))` → read inner) is the template for `fetch_onspd`; `main()` gazetteer
  assembly (~L188–197, where `artifacts["postcodes"]` is set) — swap the source to ONSPD-London; `FLOORS`
  (~L58) — raise `"postcodes"` from 1000. Publishing rides `.github/workflows/ingest.yml` (weekly +
  dispatch) → the 04:47 Worker cron swaps D1. (If option A: a one-time script + a `worker/migrations/000N`
  INSERT, no `ingest.yml` change.)

**#168 deps:** `ui/package.json` + `worker/package.json` (`overrides`/`resolutions` → find `sharp`);
`.github/dependabot.yml` (the TS + zod `ignore` blocks). After any change run `npm ci` + `npm audit
--omit=dev --audit-level=high` in EACH package.

## Standing execution contract (unchanged from 018)

Branch per topic → strict module-TDD (RED first; glue/CSS/copy/CI → e2e/dispatch) → gates (`npm --prefix
worker|ui …` lint/typecheck/test[/build/size] · `uvx ruff@0.15.22 check` · `uvx pytest -q ingest` · semgrep
· markdownlint via `rtk proxy npx … <files>`) → push → PR → CI green → owner-authorised squash on green → `git
switch main && git pull` → per data/deploy phase: `make deploy` + tier3 sweep. Creds repo-self-contained
(`.env` token-only). Conventional Commits · noreply · signing as set by the owner · git/gh credentials as set by the owner.
See this plan's Handoff section above for onboarding + the env watch-outs.
