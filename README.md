# ldnmxx-hack

> The code behind [sortmy.london](https://sortmy.london), a free guide to London's public services, and Groundwork, the config-driven agent engine it runs on.

[![Live site](https://img.shields.io/badge/live-sortmy.london-2f4cc9.svg)](https://sortmy.london)
[![Version](https://img.shields.io/badge/version-2.1.0-58f4c2.svg)](CHANGELOG.md)
[![CI](https://github.com/qte77/ldnmxx-hack/actions/workflows/ci.yml/badge.svg)](https://github.com/qte77/ldnmxx-hack/actions/workflows/ci.yml)
[![CodeQL](https://github.com/qte77/ldnmxx-hack/actions/workflows/codeql.yaml/badge.svg)](https://github.com/qte77/ldnmxx-hack/actions/workflows/codeql.yaml)
[![CodeFactor](https://www.codefactor.io/repository/github/qte77/ldnmxx-hack/badge)](https://www.codefactor.io/repository/github/qte77/ldnmxx-hack)

**Looking for a service?** Use [sortmy.london](https://sortmy.london). This page is for people who want to build on
the code.

## What

You type one question. The Worker picks a workflow, runs it, and streams back result cards that link to the official
source. The site signposts; it does not give advice.

| Workflow | What it does | Data |
|---|---|---|
| Sort My Care | Nearby GPs, dentists, hospitals and other registered care services | Care Quality Commission |
| Sort My Wander | Nearby heritage sites and green space | Historic England, Ordnance Survey |
| Sort My Food Hygiene | Official hygiene ratings near a postcode | Food Standards Agency |
| Sort My Scam Check | Looks up a firm and links to the Financial Conduct Authority register | Sample data only |
| Founder's Copilot | Matches a startup idea to grants, using a model | Demo: sample data |
| Sort My Route | Shows a step-free route | Demo: fixed example |

Groundwork is the engine underneath:

- **Workflows are config.** Each one is a JSON file in [`usecases/`](usecases/README.md). A new "nearest places" workflow
  needs data, registry entries and a JSON file, with no engine change.
- **The agent streams its interface.** Results arrive as AG-UI events and render as A2UI cards.
- **The four civic workflows use no model to produce answers.** A model may help choose the workflow when keywords are
  not enough.
- **Agents can call it too.** `POST /api/mcp` offers the four civic workflows as Model Context Protocol (MCP) tools
  ([server card](https://sortmy.london/.well-known/mcp/server-card.json)).

## How

Needs Node 24.15 or later, and [uv](https://docs.astral.sh/uv/) for the Python tests. Run `npm ci` in `ui/` and
`worker/` first. No model API key is needed, but `make dev` needs a Cloudflare login (`npx wrangler login` in
`worker/`), because the Workers AI binding always connects to Cloudflare.

```bash
make dev        # Worker (:8787) and UI (:5173), then open http://localhost:5173
make test       # UI, Worker, ingest and landscape tests
make landscape  # build the sources and use cases page into _site/
make help       # all targets
```

URL parameters, all optional:

| Parameter | Effect |
|---|---|
| `?usecase=<id>` | Opens one workflow directly. The ids are the file names in `usecases/`, such as `sort-my-care` |
| `?theme=light` or `?theme=dark` | Sets the theme; it is also in Settings |
| `?dev=1` or `?dev=0` | Shows or hides the event log and the panel for using your own model key (also `Ctrl+K` or `Ctrl+I`) |

Environment variables and deployment are in [Deploy to Cloudflare](docs/deploy-cloudflare.md). How data is collected and
updated is in [`ingest/`](ingest/README.md).

## Refs

- **Understand it:** [architecture](docs/architecture.md) · [workflows and how to add one](docs/usecase-workflows.md) ·
  [user stories](docs/UserStory.md) · [design](docs/design.md) · [glossary](docs/glossary.md)
- **Work on it:** [engineering practices](docs/engineering-practices.md) · [decisions](docs/adr/README.md) ·
  [plans](docs/plans/README.md) · [changelog](CHANGELOG.md) · [rules for coding agents](AGENTS.md)
- **London data:** [sources and use cases](https://qte77.github.io/ldnmxx-hack/), a searchable page of data sources, their
  licences where checked, and ideas for using them ([data files](data/README.md))
- **Built on:** [agenthud-agui-a2ui](https://github.com/qte77/agenthud-agui-a2ui)

The project began at the Londonmaxxing 003 hackathon in July 2026; its [original submission](docs/archive/submission.md)
is archived.

## License

[Apache-2.0](LICENSE); third-party attribution is in [NOTICE](NOTICE).
