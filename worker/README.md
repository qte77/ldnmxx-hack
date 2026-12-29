# worker/ — Cloudflare Worker (`ldnmxx-hack-worker`)

The API behind the site:

- `POST /api/run` runs a workflow and streams AG-UI events and A2UI cards. `?usecase=<id>` picks one; without it the
  router chooses.
- `POST /api/mcp` offers the four civic workflows as tools for other agents.
- `POST /api/trace` forwards browser spans.
- `GET /api/freshness` returns the date of each dataset, uncached (`src/freshness.ts`).

Self-contained (`wrangler.toml`, `package.json`, `tsconfig`); tests in `worker/test/`. Secrets are Worker
secrets only.

**Live:** serves <https://sortmy.london/api/*> via a Worker route (`wrangler.toml`). Files: `src/worker.ts`
(`runUsecase`, injection guard + per-IP rate-limit, fail-closed CORS, `/api/trace`), `src/usecases.ts` (loads/guards `usecases/*.json`),
`src/agent/model.ts` (OpenRouter call, forced `render_ui` tool, stub fallback), `src/agent/providers.ts`
(keyless free chain: Workers AI → OpenRouter `:free` → stub), `src/a2ui/cards.ts`
(deterministic stub cards from `data/demo/*.json`), `src/trace/arize.ts` (console spans + real Arize
OTLP export when `ARIZE_API_KEY`+`ARIZE_SPACE_ID` are set).

**Engine.** `src/workflows.ts` is the registry. How the workflows run is in
[architecture](../docs/architecture.md); how to add one is in
[use-case workflows](../docs/usecase-workflows.md).

**Run:** `npm run dev` (or `make dev_worker`); live logs: `npm run tail`; tests via `npm run test` (plain-vitest `worker.fetch()`);
lint via `npm run lint` (strictTypeChecked, matching `ui/`).

**Switches:** `?demo=1` forces the keyless stub even with a model key present; BYOK via
`Authorization: Bearer <key>` header + POST body `{prompt, model}`.

## Setup

Credentials are gitignored — copy the `.example` templates:

- **Deploy auth** — the full-CF deploy reads `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` from a
  gitignored **repo-root `.env`** (copy `.env.example`; auto-sourced by `scripts/provision_cf.sh` /
  `finish_cf.sh`). Token scopes + one-time setup: [`docs/deploy-cloudflare.md`](../docs/deploy-cloudflare.md).
  *(For a worker-only `wrangler deploy` you can instead `wrangler login`, or just export the two vars.)*
- **`worker/.dev.vars`** — runtime secrets/vars (`OPENROUTER_KEY`, `WORKERS_AI_MODEL` + model overrides,
  `ARIZE_*`, `ALLOWED_ORIGINS`, …). In prod, set each with `wrangler secret put <NAME>`.

**Arize (optional tracing).** Set **both** `ARIZE_API_KEY` and `ARIZE_SPACE_ID`, copied from the **same**
`app.arize.com → Space Settings` page (the key must be that space's **ingestion API key**). The exporter
sends OTLP/HTTP **JSON** (Arize accepts JSON). If ingestion returns `unable to validate authorization`
even with a fresh space key + Arize's own OTel SDK, it's an **account-side ingestion entitlement** issue —
contact Arize support (not a code/config problem). Unset → spans log to the console (no dependency).
