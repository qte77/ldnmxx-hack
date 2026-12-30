# Use-case workflows

What each workflow does, and how to add one. The Worker's `runUsecase` interpreter plays them all through
`POST /api/run?usecase=<id>` and renders built-in A2UI cards. The file format is described in
[`usecases/README.md`](../usecases/README.md); the engine is in [architecture](architecture.md).

Each stage plays its events over SSE and records one trace span. The last step is chosen by `render.mode`; prompts,
card builders and model calls stay in the Worker's code, not in the JSON.

## How to add a workflow

A "nearest places" workflow needs no engine change:

1. **Data:** add a small sample under `data/<workflow>/`. Check the licence first (`redistribute_ok` in
   `data/sources.json`); no code checks it for you. Real data also needs all of these, or visitors keep getting
   the sample without an error:
   - a parser in `ingest/parsers.py` and its fetch in `ingest/seed.py`
   - a D1 table and view in `worker/migrations/`
   - an `INGEST_TARGETS` entry in `worker/src/corpus/ingest.ts`
   - `VIEW_SQL` and `VIEW_META_KEYS` entries in `worker/src/corpus/source.ts`
   - `d1View` in the registry entry from step 2
2. **Corpus:** add an entry to `worker/src/corpus/registry.ts` with the records, postcodes, labels, attribution and the
   official link. The link belongs here, in reviewed code.
3. **Workflow file:** add `usecases/<id>.json` with `"render": { "mode": "corpus" }` and a tool stage with
   `"exec": "query_corpus", "corpus": "<id>"`. Give it `keywords` so the router can pick it.
4. **Register it in three places:** import the file in `worker/src/usecases.ts` and in `shared/usecaseCatalog.ts` (the
   home page reads this one), and add an entry to `ui/public/.well-known/agent-skills/index.json`. Without that entry the
   landscape tests and the sources and use cases page build fail.
5. **Tests:** the shared query and render are already covered, and `usecases.contract.test.ts` checks the new file. A new
   parser needs its own tests.

A different kind of lookup, such as matching a name, needs a new query registered under a new `exec`. Sort My Scam
Check is the example.

`id` and `stages[].name` also follow the `workflow-definition/v1` contract from `qte77/protocols`, shared with the
Python engine.

## Founder's Copilot (model-backed demo)

**User:** an early-stage London founder. **Data:** sample grants in `data/demo/opportunities.sample.json`. Opened
from its home-page card or `?usecase=founders-copilot`; the router never picks it.

| Stage | What it does |
|---|---|
| `assess_stage` | A model reads the idea and names the founder's stage |
| `search_opportunities` | A model ranks the sample grants, with an eligibility check first |
| `incorporate` | Adds a fixed card of verified GOV.UK and Companies House links; it files nothing |
| render | A model lays out the grant cards |

With a visitor's own key, only the render calls a model; the two model stages play their fixed events.

When no model answers, each model stage plays its fixed events and the render uses fixed cards. The run then reports
`STUB · fell back`. `?demo=1` asks for the fixed version on purpose.

**Not built:** matching founders to contacts, and live company registration. Both were deferred and their issues closed
(#9, #12). The original design is in [plan 001](plans/001-build-plan.md).

## Sort My Route (fixed demo)

**User:** a Londoner who needs a step-free route. Today it always shows the same example route
(`buildRouteCards()`). It opens from its home-page card or `?usecase=sort-my-route`; the router never picks it.

**Not built:** postcode lookup, live Transport for London journeys, a map and voice input.

## Sort My Care, Sort My Wander and Sort My Food Hygiene (nearest places)

**User:** a Londoner who wants a nearby service, a free place to walk, or a food hygiene rating. The live care data has no
community pharmacies, because the Care Quality Commission does not register them.

```text
POST /api/run?usecase=sort-my-care   (prompt: a postcode, e.g. "SW9 9SL")
  plan (read the postcode)
    → query_corpus (corpus = care) → nearest records, no outside request
      → render: cards with distance, reason, official link, date (not for Wander) and disclaimer
```

- **Query:** `worker/src/corpus/query.ts` checks and normalises the postcode, then finds the nearest records in the D1
  store. If D1 is missing, failing or empty, it uses the bundled sample,
  and the answer says so (`notice`, `sampleData`).
- **Render:** `worker/src/corpus/render.ts` builds a summary card, one card per record, and a disclaimer. Care
  shows the data date and food hygiene the inspection date; Wander shows none. The official link is written by hand in the registry, never generated.
- **Honesty:** the run reports `DEMO · deterministic`, because no model is involved. The cards signpost; they never
  triage or judge.

## Sort My Scam Check (name or number match)

**User:** a Londoner checking a firm before trusting it. It looks up a firm name or reference number and points out
look-alike names. It never says a firm is safe, and always links to the Financial Conduct Authority register.

It serves **sample data only**: the register's terms do not allow us to republish it (`data/sources.json`). The code is in
`worker/src/scam/`.
