# ui/ — SPA (Cloudflare Pages)

Vite + React + TS, built on top of `qte77/agenthud-agui-a2ui`: the site at **sortmy.london**, with a Home and a
Settings tab. It calls `POST /api/run` (SSE) and renders the A2UI cards (Column / Card / Text). The event log and key
panel stay hidden until `?dev=1` or `Ctrl+K`. Tests are in `ui/tests/`.

**Live:** <https://sortmy.london>. Key files: `src/shell/AppShell.tsx` (tabs), `src/screens/` (Home and Settings),
`src/usecase.ts` (`?usecase=` routing, tested), `src/agent/useAgentSSE.ts` (SSE transport),
`src/A2UISurface.tsx` (render seam), `src/EventStream.tsx` (dev-only event log).

**Run:** `npm run dev` (or `make dev_ui`). Scripts: `dev`, `build`, `typecheck`, `lint`, `test`, `size`.
