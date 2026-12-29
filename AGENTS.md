# AGENTS.md — ldnmxx-hack

Operating rules for agents (single source of truth).

## What this is

The code behind sortmy.london, a free guide to London's public services: a React SPA, a Cloudflare Worker with a
config-driven agent engine (AG-UI events, A2UI cards), a Python ingest, and a Python page builder.
- Resume point: latest `docs/plans/NNN-*.md` (index: `docs/plans/README.md`) · Design: `docs/design.md` ·
  Obsolete-but-historical docs: `docs/archive/`
- Architecture: `docs/architecture.md` · Use cases: `docs/usecase-workflows.md` · Glossary
  (abbreviations): `docs/glossary.md` · Architecture decisions: `docs/adr/README.md` (index —
  read this before adding or superseding an ADR)
- Engineering practices (perf/sec/ux/deploy/workflow): `docs/engineering-practices.md` ·
  recurring gotchas + fixes: `AGENT_LEARNINGS.md`

## Conventions

- **Clean root.** Runnable code in self-contained subdirs: `ui/` (SPA), `worker/` (CF Worker),
  `ingest/` (Python), `landscape/` (Python, builds the GitHub Pages site). Data in `data/`; stage defs in
  `usecases/`. No root `package.json`/`pyproject`.
- **Cloudflare Workers**, not *Workflows*. Stage defs are **JSON**, read at runtime by a small
  `runUsecase`. One `/api/run?usecase=<id>` endpoint.
- Thin **`Makefile`** is the only cross-language launcher — `make help`. Tests external to `src/`.
- **Reuse**, don't rebuild: base = `qte77/agenthud-agui-a2ui`; fetcher = `qte77/polyfetch-scrape`.

## Workflow

- **Plan mode before implementing** · **strict TDD** (tests first for load-bearing *modules*, not glue or
  one-shot scripts) · **lint + security** gate (gitleaks + Semgrep).
- Branch per topic → Conventional Commits (`.gitmessage`) → CI-gated PR → prune.
- Identity: GitHub **noreply only** (`qte77` / `93844790+qte77@users.noreply.github.com`); signing and
  credential workarounds for this machine live in private memory, not in repo files.
- **Secrets** (OpenRouter / Arize) are **Worker secrets only** — never in
  code or the SPA bundle.
- **Scraped data is ToU-gated** → `data/real/` gitignored; only synthetic or openly licensed samples are committed.

## Decisions locked

- **Built-in A2UI cards only** (Column/Card/Text); no grid library.
- **Signpost, never adjudicate:** no personal verdicts, no personal data stored on our side, verified official links only.
