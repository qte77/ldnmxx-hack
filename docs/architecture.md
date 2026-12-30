# Architecture

## One core, three seams

One `POST /api/run?usecase=<id>` endpoint → a small `runUsecase` interpreter (plan → tool → render) → A2UI cards.
The SPA has a two-tab shell (Home and Settings). A free-text question on Home is routed to a workflow
([ADR 0004](adr/0004-query-driven-auto-routing.md)); `?usecase=` skips the router for deep links.

Each workflow's stages live in `usecases/*.json`, loaded by `worker/src/usecases.ts`. Rendering and
deterministic queries are looked up **by name** in the `worker/src/workflows.ts` registry (`render` by mode:
`founders`, `route`, `corpus`, `scam`; `query` by exec), so the engine itself does not change per workflow
([ADR 0001](adr/0001-general-workflow-engine.md)).

| Render mode | Workflows | How the answer is made |
|---|---|---|
| `corpus` | Sort My Care, Sort My Wander, Sort My Food Hygiene | Nearest records to a postcode or place. No model, no outside request |
| `scam` | Sort My Scam Check | Matches a firm name or reference number against sample data. No model |
| `founders` | Founder's Copilot | Two model stages and a model-made layout over sample grants, with a fixed fallback |
| `route` | Sort My Route | Always the same fixed example |

**Corpus workflows** share one query and one render, both generic over a corpus id. The path is
`shared/sanitize.ts` → `worker/src/geo.ts` → `worker/src/corpus/*`. A new one needs data,
registry entries and a JSON file; an unregistered corpus id is rejected at startup.
[Use-case workflows](usecase-workflows.md) has the steps.

- **Store:** a corpus with a `d1View` reads Cloudflare D1 ([ADR 0002](adr/0002-real-data-store.md)). It falls back to
  the bundled sample when D1 is unbound, failing or not yet filled; the answer then says so.
- **Licences:** a person checks each licence before a source is added (`redistribute_ok` in `data/sources.json`). The
  code does not read that field; the daily swap checks only that attribution text exists, not the licence itself.
- **Bounded reads:** the query reads a box around the visitor using a `(lat, lng)` index, and widens the box when it
  finds too few results.

**The match workflow** (Sort My Scam Check) looks up a firm, not a place, so it has its own module,
`worker/src/scam/{registry,query,render}.ts`. Every result links to the Financial Conduct Authority register, and no
status is shown as "safe".

## Integrity rules

- **Model failures:** `callModelTool` in `agent/model.ts` retries once on a temporary status (429, 500, 502, 503,
  504), waiting at most 60 seconds. Every other failure stops at once and the caller uses its fallback.
- **Freshness dates:** `worker/src/dates.ts` shows the oldest valid date among the shown rows and ignores malformed ones.
- **One list of modes:** the mode and exec types are derived from one array each in `usecases.ts`, so the type checker
  catches a mode without a renderer.

## Data flow — one direction, one trust crossing

```text
user input → SPA useAgentSSE ──POST /api/run  (prompt in body; ?usecase= optional)──▶ Worker  [TRUST BOUNDARY]
                                              router: keywords → model → no match ─┐  reads the body once
                                                          workflow → runUsecase: plan → tool → render
                                 ◀─ SSE {type,text,a2uiMessages} + USECASE_RESOLVED + USAGE + RUN_FINISHED ─
   SPA: parse frames → AgentEvent → applyA2UIEvent (validated by contract.ts) → A2UI cards + event log

Out of band, on a schedule:
   weekly ingest.yml → ingest/seed.py → five open sources → files on the `corpus-data` release
   → daily Worker cron (04:47 UTC) → D1 shadow table → checks (row count, attribution) → swap → corpus_meta date
```

The sources and their files are listed in [`ingest/README.md`](../ingest/README.md).

**Routing.** The Worker reads the body once and passes the prompt to both the router and the run. The router
(`worker/src/agent/router.ts`) first scores each workflow's `keywords`. Only when that is unclear, and the text is not
flagged by `detectInjection`, does it ask a model, within a time limit (`ROUTE_BUDGET_MS`). With no confident match it
returns a card listing what the site can do. `sort-my-route` and `founders-copilot` have no keywords, so the
router never picks them.

**The browser never calls a model API.** The SPA talks only to the same-origin Worker. A visitor's own model key is
optional; it is sent to the Worker as an `Authorization` header and used there. `tests/e2e/ui_sweep.py` fails if any
request reaches a model host.

**Developer view.** The event log and the key panel stay hidden until `?dev=1`, `Ctrl+K` or `Ctrl+I`, remembered in
`localStorage["qte77-dev"]`. `?dev=0` hides them again.

**Model stages.** A stage with `exec` set to `assess_stage` or `search_opportunities` runs a forced tool call through
the same provider chain as the render, and streams the model's reasoning. If it fails, or the visitor
uses their own key, the stage plays its fixed events.

**Status chip.** Each run ends with one `USAGE` event. In the developer view a chip shows what actually happened:
`LIVE · <model> · ~N tok`, `DEMO · deterministic` or `STUB · fell back`.

## Separation of concerns

- `contract.ts` validates · `applyA2UIEvent.ts` renders · `useAgentSSE.ts` transports · `usecases.ts` loads and checks
  the workflow files · `workflows.ts` is the registry · `trace/arize.ts` records spans.
- **Trust boundary:** the SPA holds no secrets; keys are Worker secrets; the Worker makes every outside request; the CORS
  allowlist is the gate. No third-party scripts, fonts or tiles are loaded.

## Stack

- **UI:** Vite · React · TypeScript · zod · `@a2ui/react` (v0_8 API) · vitest. Versions are in `ui/package.json`.
- **Worker:** Wrangler · plain `fetch` to the model providers, or through Cloudflare AI Gateway when `AI_GATEWAY_URL` is
  set · D1 · Workers AI.
- **Ingest:** Python standard library only.

## Hosting and operations

- The SPA is on Cloudflare Pages at `sortmy.london`; the Worker is on the same-origin route `sortmy.london/api/*`, so no
  CORS is needed. See [Deploy to Cloudflare](deploy-cloudflare.md).
- **Sources and use cases page:** [`qte77.github.io/ldnmxx-hack`](https://qte77.github.io/ldnmxx-hack/) is one static page on GitHub Pages,
  separate from the app. `landscape/build_site.py` builds it from `data/sources.json`, `data/usecase-catalog.json` and
  the agent-skills index in `ui/public/.well-known/`. `pages.yml` publishes it on every push to `main`. The page shows
  when each entry was last checked; publishing it does not check the sources again.
- **Tracing:** spans go to the console. With `ARIZE_API_KEY` and `ARIZE_SPACE_ID` set, they are also exported to Arize.
- **Freshness check:** `GET /api/freshness` is public and read-only. The CI watchdog uses it to notice a stopped ingest
  without any credentials.

## Tools for other agents

`POST /api/mcp` is a route on the same Worker ([ADR 0007](adr/0007-mcp-server-deterministic-tools.md)): JSON-RPC 2.0
(`initialize`, `tools/list`, `tools/call`), its own rate limiter, and open CORS. It offers the four civic workflows as
tools: `sort_my_care`, `sort_my_wander`, `sort_my_scam_check` and `sort_my_food_hygiene`. No tool calls a model. The
scam check runs on made-up firms, and its description and every answer (`notice`, `sampleData`) say so. The other three
add the same two fields only when live records are unavailable and the sample answers. The server card is a static file at `/.well-known/mcp/server-card.json`.
