import { useCallback, useEffect, useState, type ReactNode, type SyntheticEvent } from "react";
import { A2UISurface } from "../A2UISurface";
import { EventStream } from "../EventStream";
import { matchesToggle, readDevMode, writeDevMode } from "../devmode";
import { readUsecase } from "../usecase";
import { useAgentSSE, type Byok, type RunStatus } from "../agent/useAgentSSE";
import type { EventLogEntry } from "../agent/applyA2UIEvent";
import { usecaseCatalog, type CatalogEntry } from "../../../shared/usecaseCatalog";
import { useRotatingPlaceholder } from "../useRotatingPlaceholder";
import { useCoverage } from "../useCoverage";
import { suggestionMode, type SuggestionMode } from "../suggestions";
import {
  readBorough,
  writeBorough,
  readTrustBarDismissed,
  writeTrustBarDismissed,
  readRecentUsecaseIds,
  writeRecentUsecaseIds,
} from "../prefs";
import { withLocationAnchor } from "./locationAnchor";
import { areaAsk, type AreaAsk } from "./areaAsk";
import { AreaSelect } from "../AreaSelect";
import { categoryCards } from "./categoryCards";
import { pushRecent } from "./recentUsecases";
import { resultSheetOpen } from "./resultSheetOpen";
import { ResultSheet } from "../sheet/ResultSheet";

// 018 P4: the workflow catalog is now ONE shared source of truth (shared/usecaseCatalog.ts, read by the
// Worker too) — no second, drifting UI copy. The UI needs only id→title (to name the resolved workflow +
// validate a ?usecase= deep link) and `example` (to prefill on a deep-link bypass). The no-match
// discovery card + its list are rendered SERVER-side from the same catalog.
const USECASES = usecaseCatalog();

const USECASE_IDS = USECASES.map((u) => u.id);

// 018 P5: the routable subset (keyword-carrying) — the ONLY workflows a typed ask can reach, so the only
// ones offered as suggestion chips / rotated as placeholders (founders + route are never-auto-routed,
// ADR 0004). Stable module-scope arrays so the rotating-placeholder effect doesn't re-run every render.
const ROUTABLE = USECASES.filter((u) => u.keywords.length > 0);
const ROUTABLE_EXAMPLES = ROUTABLE.map((u) => u.example);

// 024 P1: the "Common questions" card order — real, routable usecases first, the 2 never-auto-routed
// demo flows last (categoryCards.ts, unit-tested there).
const CATEGORY_CARDS = categoryCards(USECASES);

// #353: with no area set, a card or chip still submits its canned example. This note under Home's area
// select labels it as an example, and each such button points at it via aria-describedby (outside the
// button's accessible name, which stays the card title).
const EXAMPLE_NOTE_ID = "area-example-note";
function exampleNoteRef(ask: AreaAsk, area: string | null): string | undefined {
  return ask.isExample && !area ? EXAMPLE_NOTE_ID : undefined;
}

// Shared chrome-control styling: border-border-strong (not the decorative hairline) because a
// control's border IS its affordance — WCAG 1.4.11 wants 3:1, which only the strong token meets.
// 020 P4a: min 44x44 hit area (WCAG 2.5.5) so header/chip controls are usable by less-technical /
// older users and on touch — the flex centering keeps the glyph/label centred in the taller box.
const CONTROL_CLASS =
  "min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-3 py-1 rounded border border-border-strong " +
  "text-text-muted hover:border-primary " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

// 018 P5: suggestion chips + example placeholders. Same token set as CONTROL_CLASS (border-border-strong
// = the 3:1-contrast control affordance, WCAG 1.4.11) — a separate string (not `${CONTROL_CLASS} rounded-full`)
// because Tailwind utility precedence is generation-order-based, so chaining `rounded` then `rounded-full`
// would not reliably win.
const CHIP_CLASS =
  "min-h-[44px] inline-flex items-center px-4 py-2 rounded-full border border-border-strong text-text-muted " +
  "hover:border-primary hover:text-text " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

// Short model label for the chip — drop the provider path: "@cf/openai/gpt-oss-120b" → "gpt-oss-120b".
function shortModel(model: string): string {
  const tail = model.split("/").pop();
  return tail && tail.length > 0 ? tail : model;
}

// The honest 3-state HUD chip: what the LAST run actually did. Hidden until the first run reports USAGE.
// LIVE (a model answered) · DEMO (deterministic, opt-in or a canned route) · STUB (model path fell back).
function StatusChip({ status }: { status: RunStatus | null }) {
  if (!status) return null;
  const { mode, model, tokens } = status;
  const label =
    mode === "live"
      ? `LIVE · ${model ? shortModel(model) : "model"} · ~${String(tokens)} tok`
      : mode === "demo"
        ? "DEMO · deterministic"
        : "STUB · fell back";
  const color =
    mode === "live"
      ? "bg-data-positive/15 text-data-positive"
      : mode === "demo"
        ? "bg-text-muted/15 text-text-muted"
        : "bg-data-caution/15 text-data-caution";
  return (
    <span
      title={mode === "live" && model ? model : label}
      className={`px-2 py-0.5 rounded normal-case tracking-normal font-semibold truncate max-w-[70%] ${color}`}
    >
      {label}
    </span>
  );
}

// 026 P0: the real sortmy.london mark + wordmark, replacing the plain-text header label. The mark is
// the same "sort" glyph as favicon.svg — a vertical line with an up-chevron top / down-chevron bottom
// (two arrows, one each direction) — inline here (not <img src="/favicon.svg">) so it can consume the
// page's own --color-primary custom property directly, unlike the standalone favicon document. The
// wordmark reuses the existing `.font-heading` utility (index.css) for Cormorant Garamond weight 600;
// the "." is coloured via `text-primary`, matching the design's accent-on-heading treatment (Claude
// Design project b8ac2137-75ac-4283-b730-3da64859a2f4, SortMyLondon.dc.html, re-pulled 2026-09-19).
function Logo() {
  return (
    <span className="flex items-center gap-2">
      <svg
        width="24"
        height="24"
        viewBox="0 0 40 40"
        fill="none"
        stroke="var(--color-primary)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M20 5v30M13 12l7-7 7 7M13 28l7 7 7-7" />
      </svg>
      <span className="font-heading text-[20px] lowercase">
        sortmy<span className="text-primary">.</span>london
      </span>
    </span>
  );
}

// Header dev controls (⚙ Key + dev-exit, dev mode only) beside the always-on Help toggle.
// 024 P0.2: the old accent-variant + theme toggles are gone from here — variants were dropped
// (tokens.css, row 1) and Appearance now lives in Settings (see screens/Settings.tsx).
function HeaderControls(props: {
  devMode: boolean;
  onToggleHelp: () => void;
  onToggleKey: () => void;
  onExitDev: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      {/* 020 P4d: an always-on plain-language explainer — after a search the hero dek collapses, so
          less-technical / older users can re-open "what is this?" any time. */}
      <button
        type="button"
        onClick={props.onToggleHelp}
        title="What is this? How sortmy.london works"
        aria-label="What is this? How sortmy.london works"
        className={CONTROL_CLASS}
      >
        ?
      </button>
      {props.devMode && (
        <button
          type="button"
          onClick={props.onToggleKey}
          title="Bring your own model key (optional; kept in memory only)"
          className={`${CONTROL_CLASS} text-xs`}
        >
          ⚙ Key
        </button>
      )}
      {props.devMode && (
        <button
          type="button"
          onClick={props.onExitDev}
          title="Exit dev mode (Ctrl+K / Ctrl+I)"
          className={`${CONTROL_CLASS} text-xs`}
        >
          dev ✕
        </button>
      )}
    </div>
  );
}

// 020 P4d: a plain-language "what is this?" panel for less-technical / older users. Mirrors KeyPanel's
// show-gate so Home stays under the complexity gate.
function HelpPanel({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="mt-2 p-4 rounded border border-border bg-surface text-text max-w-prose" role="note">
      <p className="font-semibold">What is this?</p>
      <p className="mt-1 text-text-muted">
        sortmy.london is a free tool that helps you find official London public services — GPs,
        hospitals and dentists, parks and heritage, food-hygiene ratings, and firm/scam checks. Type what you need and
        a place (a postcode like E8 3GT, or an area like Camden). We show the nearest official records and
        link you to the real page. No account, no cookies, no advice — just signposts to the official source.
      </p>
      {/* 021 P2: the freshness explanation the hero used to lead with. It belongs here and on every
          result card (each carries its own date) — not in the fold's value slot. */}
      <p className="mt-2 text-text-muted">
        It is not a live search: we keep a snapshot of official registers — CQC, the Food Standards Agency,
        Historic England, Ordnance Survey — refreshed weekly. Every result shows the date on the record
        itself and links to the live page, so you can always confirm at the source.
      </p>
    </div>
  );
}

// Optional BYOK key + model inputs (dev mode only) — in memory, forwarded to the Worker per request.
function KeyPanel(props: {
  show: boolean;
  apiKey: string;
  model: string;
  setApiKey: (v: string) => void;
  setModel: (v: string) => void;
}) {
  if (!props.show) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 py-2 border-b border-border">
      <input
        type="password"
        value={props.apiKey}
        onChange={(e) => props.setApiKey(e.target.value)}
        placeholder="OpenRouter API key (optional, in-memory only)"
        className="flex-1 min-w-48 px-2 py-1 rounded border border-border-strong bg-bg text-text text-sm"
      />
      <input
        type="text"
        value={props.model}
        onChange={(e) => props.setModel(e.target.value)}
        placeholder="model, e.g. anthropic/claude-haiku-4.5"
        className="w-72 px-2 py-1 rounded border border-border-strong bg-bg text-text text-sm"
      />
    </div>
  );
}

// The dev-only AG-UI event console + honest status chip.
function DevConsole(props: { show: boolean; status: RunStatus | null; events: EventLogEntry[] }) {
  if (!props.show) return null;
  return (
    <section className="mt-6 border border-border rounded flex flex-col min-h-64">
      <div className="h-10 flex items-center justify-between gap-2 px-2 border-b border-border text-xs font-semibold text-data-positive uppercase tracking-wide">
        <span>AG-UI Events</span>
        <StatusChip status={props.status} />
      </div>
      <div className="flex-1 min-h-0">
        <EventStream events={props.events} />
      </div>
    </section>
  );
}

// 018 P5: the hero — eyebrow + H1 + the single input, plus (empty state only) the collapsible dek,
// suggestion chips, and rotating example placeholder. Extracted from Home so each component's
// cyclomatic complexity stays in budget; owns the input-focus + rotating-placeholder state.
// 020 P3: one chip row, reused for the empty-state "Try:" prompts and the post-results "Try another:"
// pivot — so the example workflows are always one tap away, never hidden forever after the first search.
// #353: each chip shows and submits the ask for the saved area (areaAsk.ts). An ask that names no
// place (the scam check) still gets the area appended by submitPrompt's withLocationAnchor, as before.
function SuggestionChips({
  label,
  ariaLabel,
  onPick,
  area,
}: {
  label: string;
  ariaLabel: string;
  onPick: (text: string) => void;
  area: string | null;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label={ariaLabel}>
      <span className="text-sm text-text-muted">{label}</span>
      {ROUTABLE.map((u) => {
        const ask = areaAsk(u, area);
        return (
          <button
            key={u.id}
            type="button"
            onClick={() => onPick(ask.text)}
            aria-describedby={exampleNoteRef(ask, area)}
            className={CHIP_CLASS}
          >
            {ask.text}
          </button>
        );
      })}
    </div>
  );
}

// The post-results pivot row — its own component so the mode branch lives here, not in Home.
function TryAnotherRow({
  mode,
  onPick,
  area,
}: {
  mode: SuggestionMode;
  onPick: (text: string) => void;
  area: string | null;
}) {
  if (mode !== "tryAnother") return null;
  return <SuggestionChips label="Try another:" ariaLabel="Try another search" onPick={onPick} area={area} />;
}

// 024 P2: the block that used to sit directly in <main> after a search — MOVED (not duplicated) into
// the ResultSheet overlay. Extracted to its own component so Home() itself stays under the complexity
// gate (the file's established reason for splitting components, see Hero's comment above).
function ResultBody({
  error,
  errorMsg,
  activeTitle,
  showSampleNote,
  isRunning,
  suggestions,
  onPick,
  area,
  devMode,
  status,
  events,
}: {
  error: string | null;
  errorMsg: string | null;
  activeTitle: string | undefined;
  showSampleNote: boolean;
  isRunning: boolean;
  suggestions: SuggestionMode;
  onPick: (text: string) => void;
  area: string | null;
  devMode: boolean;
  status: RunStatus | null;
  events: EventLogEntry[];
}) {
  const announce = activeTitle ? `Showing: ${activeTitle}` : "";
  return (
    <>
      {/* 024 P2: Scam Check has no live corpus (synthetic sample only) — say so beside the result
          itself, not just on the Home card, so nobody mistakes it for a real regulatory check. */}
      {showSampleNote && (
        <p className="px-3 py-2 text-sm text-text border border-border rounded bg-data-caution/10" role="note">
          Sample data — not a live FCA lookup. Always confirm on the official FCA register.
        </p>
      )}

      {error && (
        <div role="alert" className="mt-3 px-3 py-2 text-sm text-data-negative border border-border rounded">
          {errorMsg}
        </div>
      )}

      {/* 024 P2 fix: the sheet's own header now shows this SAME text visibly (ResultSheet's `label`
          prop) and carries it as the dialog's accessible name — this paragraph would otherwise
          duplicate it on screen. It stays for screen readers only: aria-live still announces the
          router's choice as a live-region change (belt-and-braces alongside the dialog's accessible
          name, which the label prop covers on mount/focus but a live region also covers mid-session,
          e.g. a "Try another:" chip changing the workflow without remounting the sheet). */}
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>

      <div aria-live="polite" aria-busy={isRunning} className="mt-3">
        <A2UISurface />
      </div>

      <TryAnotherRow mode={suggestions} onPick={onPick} area={area} />

      <DevConsole show={devMode} status={status} events={events} />
    </>
  );
}

// 021 P2: the value proposition, in the slot the freshness caveat used to hold. A visitor's first
// question is "what does this know?", and until now the page only answered it after a successful query.
// Two lines: WHAT is covered, then the PROOF of scale. The count is live (useCoverage) and simply absent
// if the endpoint cannot be read — the categories still carry the message.
function CoverageLine({ count }: { count: string | null }) {
  return (
    <div className="mt-3 max-w-prose">
      <p className="text-text font-semibold">
        GPs · hospitals · dentists · food hygiene ratings · parks &amp; heritage · firm checks
      </p>
      <p className="mt-1 text-text-muted">
        {count ? (
          <>
            <span className="text-text font-semibold">{count}</span> official London records — free, no
            sign-up, no account.
          </>
        ) : (
          <>Official London records — free, no sign-up, no account.</>
        )}
      </p>
    </div>
  );
}

// 021 P3: show the ANSWER before the first query. The strongest first-glance asset the app had was a
// result card — name, distance, date, official link — and it was invisible until a search succeeded.
// This is a real committed record (data/food-hygiene/establishments.sample.json, fhrs-1558876), rendered
// as copy and labelled as an example, so nothing here can be mistaken for a live result.
//
// Built from the card TOKENS rather than the `.qte-card` class: that rule is scoped under
// `.a2ui-surface` in index.css (the library's reset root), and borrowing the class outside that scope
// would couple this static card to the A2UI surface's styling contract. A few duplicated utilities beat
// the wrong abstraction here (AHA). 024 P6: transparent+bordered, matching qte-card's own design-match
// retheme — this card exists to preview what a real result card looks like, so it should look like one.
function SampleCard() {
  return (
    <div className="mt-6">
      <p className="text-sm text-text-muted">Here&apos;s what you get:</p>
      <div
        className="mt-2 max-w-prose p-4 rounded-[var(--radius-card)] border border-border"
        role="note"
        aria-label="Example of a result card"
      >
        <p className="flex items-baseline justify-between gap-3">
          <span className="font-semibold text-text">Brixton Kebab</span>
          <span className="text-sm text-text-muted whitespace-nowrap">Example</span>
        </p>
        <p className="mt-1 text-sm text-text-muted">120 m · near SW9 9SL</p>
        <p className="mt-1 text-sm text-text-muted">
          Food hygiene rating 4, inspected 2026-05-20 — confirm on the official FSA page.
        </p>
      </div>
    </div>
  );
}

// 026 P1: per-usecase decorative glyph for the icon-only category-card grid (SortMyLondon.dc.html,
// re-pulled 2026-09-19 — 24x24 stroke icons, stroke-width 1.8, round caps/joins, same stroke-icon
// family as Logo() above and Settings.tsx's SectionHeading icons). Keyed by catalog `id` (stable —
// titles could theoretically change) so this needs no changes to shared/usecaseCatalog.ts or
// usecases/*.json. The wrapping icon-circle (CategoryIcon below) already supplies the circular
// badge, so none of these paths draw their own outer circle/frame.
const CATEGORY_ICON_PATHS: Record<string, ReactNode> = {
  // Care — a medical cross.
  "sort-my-care": <path d="M12 5v14M5 12h14" />,
  // Wander — a two-tier conifer (canopy + trunk). A single triangle read too close to the Logo's own
  // up-chevron mark in review (screenshot check) — the second, wider tier's "shoulders" are what make
  // this read as a tree rather than an arrow.
  "sort-my-wander": (
    <>
      <path d="M12 2 17 9H14.5L19 16H5L9.5 9H7z" />
      <path d="M12 16v5" />
    </>
  ),
  // Scam Check — a shield.
  "sort-my-scam-check": <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
  // Food Hygiene — a 5-point star: the FSA's own 0-5 hygiene-rating unit, so this is the most literal
  // (not just decorative) icon of the six — chosen over a fork/knife for that reason.
  "sort-my-food-hygiene": (
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  ),
  // Founder's Copilot — a briefcase.
  "founders-copilot": (
    <>
      <rect x="2" y="7" width="20" height="14" rx="2" />
      <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
    </>
  ),
  // Route — a map pin (same glyph as Settings.tsx's LocationIcon — both are location-flavoured).
  "sort-my-route": (
    <>
      <path d="M12 21s-7-6.5-7-11a7 7 0 1 1 14 0c0 4.5-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
};

// aria-hidden: decorative only. The button's own text content (title + Demo/sample-data labels, when
// present) carries the accessible name — the same division of labour Settings.tsx's section-heading
// icons already use (PR #314), just applied to a button's accessible name instead of adjacent text.
function CategoryIcon({ id }: { id: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex items-center justify-center w-[2.4em] h-[2.4em] rounded-full bg-primary/10 border border-primary/40 text-primary"
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {CATEGORY_ICON_PATHS[id]}
      </svg>
    </span>
  );
}

// 024 P1 / 026 P1: one card per catalog entry. The 4 real, routable usecases render like an ordinary
// corpus lookup; the 2 never-auto-routed demo flows (ADR 0004 — no keywords, a card tap is the ONLY way
// to reach them) carry a visibly distinct "Demo" badge so they never read as a real signpost. Scam
// Check additionally carries a "sample data" note — it has no live corpus, a synthetic sample only.
// 026 P1 (design-match): icon-only card face — the blurb no longer renders on the card itself; it moves
// to the button's native `title` tooltip AND stays reachable after a tap via the ResultSheet's own
// summary line (sheetMeta() below already reads entry.blurb for that), so no information is lost.
function CategoryCard({
  entry,
  onPick,
  disabled,
  area,
}: {
  entry: CatalogEntry;
  onPick: (text: string, usecaseId: string) => void;
  disabled: boolean;
  area: string | null;
}) {
  const isDemo = entry.keywords.length === 0;
  // #353: a tap asks for the saved area, not the canned example's postcode (areaAsk.ts).
  const ask = areaAsk(entry, area);
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onPick(ask.text, entry.id)}
      aria-describedby={exampleNoteRef(ask, area)}
      title={entry.blurb}
      // 024 P2 fix: submitPrompt no-ops while a run is in flight (never relabels the sheet mid-stream) —
      // disable the visible affordance too, so that no-op has a reason instead of reading as broken.
      // 024 P6: transparent + shadow-sm matches the design's `.card.elev-sm` (Common questions cards) —
      // border-only with a whisper of shadow, not the filled --surface-lift card model.
      // 026 P1: centred column layout (icon + title, no blurb) replacing the old left-aligned row.
      className="flex flex-col items-center gap-2 text-center p-4 rounded-[var(--radius-card)] shadow-[var(--shadow-sm)] border border-border hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-border"
    >
      <CategoryIcon id={entry.id} />
      <span className="font-heading text-text">{entry.title}</span>
      {isDemo && (
        <span className="px-2 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wide bg-text-muted/15 text-text-muted">
          Demo
        </span>
      )}
      {entry.sampleData && <span className="text-xs text-data-caution">Sample data — not a live check</span>}
    </button>
  );
}

// 024 P6 (design-match): the ResultSheet's dialog-anatomy props, bundled off one catalog entry. A
// standalone function (not 4 separate `activeDef?.x` accesses inline at the call site) keeps Home()'s
// own cyclomatic complexity in budget — each optional-chain access is a branch the `complexity` rule
// counts, and Home() already carries several from its own state derivations.
function sheetMeta(entry: CatalogEntry | undefined) {
  return {
    summary: entry?.blurb,
    source: entry?.source,
    officialLink: entry?.officialLink,
    freshnessKey: entry?.freshnessKey,
  };
}

// 024 P1: always visible on Home, independent of search state — a standing way to ask a next question
// (results live in the ResultSheet overlay, not inline, so there is no "collapse after first search"
// reason to hide this the way the Hero's own extras collapse). No service-notice band, no "Recently
// looked up" — both dropped per the plan (no honest backing data yet).
function CategoryCardList({
  onPick,
  disabled,
  area,
}: {
  onPick: (text: string, usecaseId: string) => void;
  disabled: boolean;
  area: string | null;
}) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-bold text-text">Common questions</h2>
      {/* 026 P1 (design-match): 2 columns at every width, not just from sm: up — the design's own
          grid-template-columns:1fr 1fr has no responsive fallback, and icon-only cards are compact
          enough to keep 2-up on a phone. */}
      <div className="mt-3 grid gap-3 grid-cols-2">
        {CATEGORY_CARDS.map((entry) => (
          <CategoryCard key={entry.id} entry={entry} onPick={onPick} disabled={disabled} area={area} />
        ))}
      </div>
    </section>
  );
}

// 026 P2: "Recently looked up" — a ring buffer of the last 3 distinct usecases the user actually
// SELECTED (a category-card tap, not free-text search — see submitPrompt's usecaseId-defined branch
// in Home() below), rendered as outline chips (reusing CHIP_CLASS, the same outline-chip style
// SuggestionChips already uses) above the category grid. Tapping a chip re-runs that usecase's
// example query via the same submitPrompt(text, usecaseId) funnel a card tap already uses. Ids are
// looked up against the SAME module-scope USECASES catalog every other title lookup in this file
// uses (no second title source) — an id that no longer resolves (e.g. a stale pref from a removed
// usecase) is silently dropped rather than rendering a broken chip.
function RecentChips({
  ids,
  onPick,
  disabled,
  area,
}: {
  ids: readonly string[];
  onPick: (text: string, usecaseId: string) => void;
  disabled: boolean;
  area: string | null;
}) {
  const entries = ids
    .map((id) => USECASES.find((u) => u.id === id))
    .filter((u): u is CatalogEntry => u !== undefined);
  if (entries.length === 0) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Recently looked up">
      <span className="text-sm text-text-muted">Recently looked up:</span>
      {entries.map((entry) => {
        const ask = areaAsk(entry, area);
        return (
          <button
            key={entry.id}
            type="button"
            disabled={disabled}
            onClick={() => onPick(ask.text, entry.id)}
            aria-describedby={exampleNoteRef(ask, area)}
            // CHIP_CLASS carries no disabled: utilities (SuggestionChips never disables) — CategoryCard's
            // own disabled treatment appended here so a run-in-flight chip doesn't look tappable while
            // submitPrompt is silently no-op'ing it.
            className={`${CHIP_CLASS} disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {entry.title}
          </button>
        );
      })}
    </div>
  );
}

// 026 P1: the pin icon for the borough-switcher button, matching the design's location-icon stroke
// style (24x24 viewBox, stroke-width 2, round caps/joins) — same glyph as Settings.tsx's LocationIcon
// but not imported from there (that one is a section-heading icon, a different visual role; AHA).
// Decorative only — aria-hidden, the button's own text carries the accessible name.
function LocationPinIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 21s-7-6.5-7-11a7 7 0 1114 0c0 4.5-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

// 026 P1: the design's borough-switcher button (SortMyLondon.dc.html's `goSettings` header button) —
// replaces the old static "London public services · free, no sign-up" line. Unlike the mock (which
// always has a borough), this app's borough is optional (prefs.ts's readBorough returns
// `string | null`), so the unset state shows a neutral call-to-action instead of blank uppercase text.
// #353: takes Home's `area` state, so a change in Home's own area select shows here at once.
function BoroughSwitcher({ onGoSettings, area }: { onGoSettings: () => void; area: string | null }) {
  const borough = area;
  const boroughLine = borough ? `${borough}, London` : "Set your area";
  return (
    <button
      type="button"
      onClick={onGoSettings}
      className="min-h-[44px] inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="uppercase">{boroughLine}</span>
      <LocationPinIcon />
      <span className="underline">Change</span>
    </button>
  );
}

function Hero({
  prompt,
  setPrompt,
  onSubmit,
  submitPrompt,
  isRunning,
  stop,
  showExamples,
  coverage,
  onGoSettings,
  area,
  onAreaChange,
}: {
  prompt: string;
  setPrompt: (v: string) => void;
  onSubmit: (e: SyntheticEvent) => void;
  submitPrompt: (text: string) => void;
  isRunning: boolean;
  stop: () => void;
  showExamples: boolean;
  coverage: string | null;
  onGoSettings: () => void;
  area: string | null;
  onAreaChange: (v: string | null) => void;
}) {
  const [inputFocused, setInputFocused] = useState(false);
  const placeholder = useRotatingPlaceholder(ROUTABLE_EXAMPLES, inputFocused || prompt.length > 0);
  return (
    <section className="pt-6 sm:pt-10">
      <BoroughSwitcher onGoSettings={onGoSettings} area={area} />
      {/* 026 P1: deliberate content change, confirmed with the user — was "Ask in your own words. Get
          the official source." */}
      <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-text">What do you need sorted?</h1>
      {showExamples && <CoverageLine count={coverage} />}

      <form onSubmit={onSubmit} className="mt-5 flex flex-col sm:flex-row gap-2">
        <label htmlFor="civic-query" className="sr-only">
          Ask in your own words
        </label>
        <input
          id="civic-query"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onFocus={() => setInputFocused(true)}
          onBlur={() => setInputFocused(false)}
          placeholder={`e.g. ${placeholder}`}
          autoComplete="off"
          className="min-h-[44px] flex-1 px-3 py-2 rounded border border-border-strong bg-bg text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        />
        {isRunning ? (
          <button type="button" onClick={stop} className={`${CONTROL_CLASS} px-4 py-2`}>
            Stop
          </button>
        ) : (
          <button type="submit" className="btn-outline-primary">
            Find it
          </button>
        )}
      </form>

      {/* #353: the area in place, so a first personal answer is pick an area, then tap a card (budget:
          2 taps + 1 field, asserted in tests/e2e/ui_sweep.py). The same stored value as Settings'
          select (AreaSelect.tsx); #351's area chip replaces this layout. */}
      <AreaSelect
        id="area-select"
        className="mt-3 max-w-xs"
        value={area}
        onChange={onAreaChange}
        hintId={EXAMPLE_NOTE_ID}
        hint={area ? undefined : "Not set: the questions below use an example postcode."}
      />

      {showExamples && (
        <>
          <SuggestionChips label="Try:" ariaLabel="Try an example" onPick={submitPrompt} area={area} />
          <SampleCard />
          {/* 021 P2: the honesty line stays visible — one compact sentence, below the value, with the
              full explanation one tap away in "?" (HelpPanel). It is repeated on every result card. */}
          <p className="mt-4 text-sm text-text-muted max-w-prose">
            A weekly snapshot of official registers, not a live search — every result carries its own date
            and links to the official page. No cookies; anonymous page-view counts only.
          </p>
        </>
      )}
    </section>
  );
}

// 026 row 4 (design-match): "Free · No sign-up · No cookies" — a dismissible trust bar above the
// category grid. Unlike the design mock (whose `trustBarDismissed` resets every mount), this app
// persists the dismissal via prefs.ts's readTrustBarDismissed/writeTrustBarDismissed, matching how
// every other Settings-driven preference already persists. `useState(() => ...)` reads the stored
// value once at mount (not on every render) — the same lazy-init idiom this file's own `devMode` state
// already uses (`useState(() => readDevMode(location.search))`, below in Home()).
function TrustBar() {
  const [dismissed, setDismissed] = useState(() => readTrustBarDismissed());
  if (dismissed) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-2 border border-border rounded-[var(--radius-md)] py-[var(--space-2)] px-[var(--space-3)]">
      <span className="text-xs text-text-muted">Free · No sign-up · No cookies</span>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => {
          writeTrustBarDismissed(true);
          setDismissed(true);
        }}
        className="btn-ghost"
      >
        ×
      </button>
    </div>
  );
}

export function Home({ onGoSettings }: { onGoSettings: () => void }) {
  const { eventLog, isRunning, error, run, stop, status, resolved } = useAgentSSE();
  // ?usecase=<id> is an explicit BYPASS (deep link / founders demo) — null ⇒ the Worker auto-routes
  // the typed ask. Fixed for the session (from the URL); a bypass deep link prefills its example.
  const bypass = readUsecase(location.search, USECASE_IDS);
  const bypassDef = USECASES.find((u) => u.id === bypass);
  const [prompt, setPrompt] = useState<string>(bypassDef?.example ?? "");
  const [showKey, setShowKey] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  // No env prefill — VITE_* is inlined into the build, so a key here would ship in the bundle. The ⚙ Key
  // panel starts empty; a user-entered key is forwarded to the Worker per request and resolved server-side.
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  // Dev mode reveals the AG-UI console + ⚙ Key panel (hidden in the civic default). Ctrl+K / Ctrl+I or
  // ?dev=1 toggles it; the choice persists in localStorage (qte77-dev).
  const [devMode, setDevMode] = useState(() => readDevMode(location.search));
  // 018 P5: collapse the hero dek + suggestion chips once a search has happened, so results lead.
  // 020 P3: the chips return as a compact "try another" row after results land, so a user can pivot.
  const hasSearched = isRunning || eventLog.length > 0;
  const suggestions = suggestionMode({ hasSearched, isRunning });
  // 021 P2: the live record count for the hero's coverage line (null until read; null forever if the
  // freshness endpoint cannot be reached — the line then states the categories alone).
  const coverage = useCoverage();

  // 024 P2: which usecase actually drove the CURRENT/last submission. `resolved` (USECASE_RESOLVED)
  // only fires when the Worker auto-routes a prompt-only ask — worker.ts's resolveTarget marks any
  // explicit ?usecase= run (a category-card tap, or a deep link) `routed: false` and never emits it. So
  // a card tap needs its own tracking, seeded from the mount-time bypass so a deep link is honoured
  // immediately, before any submission.
  const [activeUsecaseId, setActiveUsecaseId] = useState<string | undefined>(bypass ?? undefined);
  // 024 P2: has the sheet been explicitly dismissed since the last submission? Reset on every
  // submitPrompt call so a new search always reopens it, even after a manual close.
  const [dismissed, setDismissed] = useState(false);
  // resultSheetOpen.ts (unit-tested) — deliberately not just `hasSearched`, see its comment: a failed
  // run must keep the sheet open to show the error, even though `hasSearched` itself reverts to false.
  const sheetOpen = resultSheetOpen({ hasSearched, error, dismissed });

  // 026 P2: "Recently looked up" — read the persisted ring buffer once at mount (lazy `useState` init,
  // the same idiom TrustBar's own `useState(() => readTrustBarDismissed())` above already uses), then
  // update local state + persist together on every real selection (submitPrompt's usecaseId-defined
  // branch below).
  const [recentIds, setRecentIds] = useState<string[]>(() => readRecentUsecaseIds());

  // #353: the saved area, read once at mount (Home remounts on every tab switch, so a change made in
  // Settings is picked up) and written through the same prefs.ts store Settings uses.
  const [area, setArea] = useState<string | null>(() => readBorough());
  const pickArea = useCallback((v: string | null) => {
    writeBorough(v);
    setArea(v);
  }, []);

  // The workflow actually driving the CURRENT/last run, looked up in the SAME catalog the cards render
  // from — so the "Showing …" announcement and the Scam Check sample-data note both key off one source
  // of data, never a second hardcoded usecase id.
  const activeDef = USECASES.find((u) => u.id === (resolved?.usecase ?? activeUsecaseId));
  const activeTitle = activeDef?.title;
  const showSampleNote = activeDef?.sampleData === true;
  const activeSheetMeta = sheetMeta(activeDef);

  // 018 P5: shared submit — a chip click and the form both funnel through here. Pass the text DIRECTLY
  // (not the `prompt` state, which setPrompt hasn't committed yet on a chip click) to dodge a stale closure.
  // 024 P0.2: `usecaseId` is a NEW optional per-submission override — row 4's category-card tap passes
  // its own id here, without touching the URL/mount-time `bypass`. Falls back to the mount-time bypass,
  // then to the Worker's auto-router, exactly as before.
  // 024 P1: applied here (not at each call site) so EVERY Home submission — hero search, "Try:"/"Try
  // another:" chips, and category-card taps alike — gets the same default-location ANCHOR, one place,
  // DRY. #353: the anchor is Home's `area` state, the same value the area select and the cards use
  // (read from prefs.ts at mount, written by both Home and Settings).
  // 024 P2 fix: mirror useAgentSSE's own `if (isRunning) return` — `run()` already silently no-ops a
  // tap while a request is in flight, but this callback used to update activeUsecaseId/dismissed FIRST,
  // so a card tap during a still-streaming run would relabel the sheet ("Showing: Sort My Care", no
  // sample-data note) and reopen it over results that are still the PREVIOUS run's (e.g. synthetic Scam
  // Check cards streaming in under a "Sort My Care" title) — the exact honesty failure row 5 exists to
  // prevent. Bailing out before any state changes keeps a tap during a run a true no-op, everywhere.
  const submitPrompt = useCallback(
    (text: string, usecaseId?: string) => {
      if (isRunning) return;
      setPrompt(text);
      setActiveUsecaseId(usecaseId ?? bypass ?? undefined);
      setDismissed(false);
      // 026 P2: only a concrete usecaseId is "the user actually selected a specific usecase" (a
      // category-card or recent-chip tap) — free-text hero search / "Try:" chips call submitPrompt(text)
      // with no second argument and are deliberately excluded (an auto-routed ask, not a selection).
      // Functional setState (not reading `recentIds` from the closure) so this branch needs no extra
      // useCallback dependency.
      if (usecaseId) {
        setRecentIds((prev) => {
          const next = pushRecent(prev, usecaseId);
          writeRecentUsecaseIds(next);
          return next;
        });
      }
      const anchored = withLocationAnchor(text, area);
      const byok: Byok | undefined = apiKey ? { apiKey, model } : undefined;
      void run(anchored, byok, false, usecaseId ?? bypass ?? undefined);
    },
    [run, apiKey, model, bypass, isRunning, area],
  );

  const onSubmit = useCallback(
    (e: SyntheticEvent) => {
      e.preventDefault();
      submitPrompt(prompt);
    },
    [submitPrompt, prompt],
  );

  // Dev-mode toggle: Ctrl+K / Ctrl+I flips it (persisted), so the dev console is reachable without any
  // civic-facing chrome — a civic visitor never sees it; a developer/debugger opts in.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!matchesToggle(e)) return;
      e.preventDefault();
      setDevMode((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Persist dev-mode (and reflect an explicit ?dev=1 / ?dev=0) so it survives a reload without the param.
  useEffect(() => {
    writeDevMode(devMode);
  }, [devMode]);

  // No auto-run on load: a page refresh never fires a request — the workflow runs only on submit.
  // In dev mode the raw error shows; a civic visitor gets a calm, non-technical line instead.
  const errorMsg = devMode
    ? error
    : "Sorry — we couldn't reach the service just now. Please check your connection and try again in a moment.";

  return (
    <>
      <header className="flex items-center justify-between gap-3 py-3">
        <Logo />
        <HeaderControls
          devMode={devMode}
          onToggleHelp={() => setShowHelp((v) => !v)}
          onToggleKey={() => setShowKey((v) => !v)}
          onExitDev={() => setDevMode(false)}
        />
      </header>

      <HelpPanel show={showHelp} />
      <KeyPanel show={devMode && showKey} apiKey={apiKey} model={model} setApiKey={setApiKey} setModel={setModel} />

      <main className="flex-1">
        {/* One input, one action. The workflow is chosen by the Worker's router from what's typed. */}
        <Hero
          prompt={prompt}
          setPrompt={setPrompt}
          onSubmit={onSubmit}
          submitPrompt={submitPrompt}
          isRunning={isRunning}
          stop={stop}
          showExamples={suggestions === "hero"}
          coverage={coverage}
          onGoSettings={onGoSettings}
          area={area}
          onAreaChange={pickArea}
        />

        <TrustBar />

        {/* 026 P2: placed right above the category grid (the plan's own "above/below" wording — this
            is the reasonable default), only rendered once a real selection exists. */}
        <RecentChips ids={recentIds} onPick={submitPrompt} disabled={isRunning} area={area} />

        {/* 024 P1: always visible, independent of search state — results now live in the ResultSheet
            overlay below, not inline, so there is no "hide after first search" reason to hide this too. */}
        <CategoryCardList onPick={submitPrompt} disabled={isRunning} area={area} />
      </main>

      {/* 024 P2: results moved out of <main> into a bottom-sheet overlay, driven by the same
          submitPrompt funnel that opens it. Closing only hides the sheet — the run underneath (and its
          eventLog/status/error state, held in this component) is untouched, so reopening by searching
          again shows it continuing or its finished result. */}
      <ResultSheet
        open={sheetOpen}
        onClose={() => setDismissed(true)}
        isRunning={isRunning}
        onStop={stop}
        // 024 P6 (design-match): the visible title is now the plain workflow name (matching the
        // design's dialog-title, e.g. "Sort My Care") — the "Showing: …" phrasing survives only in the
        // sr-only live-region announcement below, which is what a screen-reader actually needs to hear
        // on a mid-session change.
        label={activeTitle ?? "Search results"}
        summary={activeSheetMeta.summary}
        source={activeSheetMeta.source}
        officialLink={activeSheetMeta.officialLink}
        freshnessKey={activeSheetMeta.freshnessKey}
      >
        <ResultBody
          error={error}
          errorMsg={errorMsg}
          activeTitle={activeTitle}
          showSampleNote={showSampleNote}
          isRunning={isRunning}
          suggestions={suggestions}
          onPick={submitPrompt}
          area={area}
          devMode={devMode}
          status={status}
          events={eventLog}
        />
      </ResultSheet>

      <footer className="mt-8 py-3 text-sm text-text-muted border-t border-border">
        We find it. You sort it. A signpost to official public services, not advice. Built to WCAG 2.1
        AA.{" "}
        <span title="deployed release" className="whitespace-nowrap font-mono">
          v{__APP_VERSION__}
        </span>
      </footer>
    </>
  );
}
