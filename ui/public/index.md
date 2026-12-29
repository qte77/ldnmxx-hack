# sortmy.london

A free civic wayfinder for London public services. Ask a question in your own words (plus a
postcode or place) and it signposts you to the official public-service record. It never gives
advice, and it links to the official source so you can confirm it yourself.

**We find it. You sort it.** No account, no cookies, no tracking beyond anonymous page-view
counts.

## What it covers

- **Sort My Care** — NHS and public health services near a postcode (GPs, hospitals,
  dentists). Community pharmacies are not listed. Source: Care Quality Commission.
- **Sort My Wander** — parks, green spaces and listed heritage sites near a postcode. Source:
  Historic England & Ordnance Survey.
- **Sort My Food Hygiene** — official food hygiene ratings for restaurants and takeaways near a
  postcode. Source: Food Standards Agency.
- **Sort My Scam Check** — shows how a check against the Financial Conduct Authority (FCA) register
  could work. *Made-up firms only: it cannot check a real firm.* Use the
  [official FCA register](https://register.fca.org.uk/) for that.

Two further workflows exist as demos only (never auto-routed; opened from the home page or a
link): **Sort My Route** (one fixed example of a step-free route) and **Founder's Copilot**
(an AI model matches a startup idea to sample grants, with a fixed answer as fallback).

## How current the data is

Results come from a weekly-to-daily snapshot of official registers, not a live search. Care results
show the data date and food hygiene results the inspection date; green-space and heritage results
show none. Each links to an official page. `GET /api/freshness` returns the ingest date and row count
of each register dataset (not the scam check or the demos).

## For developers and agents

- API: `POST /api/run`, `GET /api/freshness`, and `POST /api/mcp` for MCP tools. The first two are described at
  [`/openapi.json`](https://sortmy.london/openapi.json) and
  [`/.well-known/api-catalog`](https://sortmy.london/.well-known/api-catalog).
- Workflow catalog: [`/.well-known/agent-skills/index.json`](https://sortmy.london/.well-known/agent-skills/index.json).
- Auth: none required — see [`/auth.md`](https://sortmy.london/auth.md).
- Agent-facing overview: [`/llms.txt`](https://sortmy.london/llms.txt).
- Source, and each workflow's real definition (`usecases/*.json`): [github.com/qte77/ldnmxx-hack](https://github.com/qte77/ldnmxx-hack).
