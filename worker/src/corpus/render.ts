import { cardsBatch, appendDisclaimer, type CardSpec } from "../a2ui/cards";
import type { CorpusQuery } from "./contract";
import { formatDateLabel } from "../dates";

// Keeps the lines that have something to say, so an absent claim leaves no gap.
function present(lines: (string | null | undefined)[]): string[] {
  return lines.filter((line): line is string => Boolean(line));
}

// Build the A2UI batch for ANY deterministic corpus workflow from its query result. Reuses cardsBatch
// (one card builder, every workflow) + appendDisclaimer (the "confirm with the official source"
// caveat, pointed at THIS corpus's curated link). Corpus freshness is shown IN the summary card —
// honest about staleness at the point of use.
//
// Shape-agnostic by design: each row supplies its own pre-formatted `line`, so a match-shaped
// workflow (Scam) reuses this render verbatim rather than forcing a refactor.
export function buildCorpusCards(q: CorpusQuery): unknown[] {
  const { labels } = q;
  if (q.rows.length === 0) {
    // 021 P4: when the ask routed correctly but carried no location ("where can I take my kids this
    // weekend"), this card is the visitor's FIRST impression. Word it as one step short of an answer —
    // we understood the ask, we just need the where — rather than as a form error. The per-corpus
    // emptyInvalidHint below already supplies concrete examples to type.
    const empty: CardSpec = {
      key: "empty",
      title: q.query ? `No ${labels.noun}s found near ${q.query}` : "Almost — which part of London?",
      lines: q.query ? present([q.notice, labels.emptyUnknownHint, labels.coverageNote]) : [labels.emptyInvalidHint],
    };
    return appendDisclaimer(cardsBatch([empty]), labels.officialLink, labels.attribution);
  }
  const count = q.rows.length;
  // P3 (#225): word the date claim per THIS corpus's date semantics (a genuine freshness date vs a
  // record's own listing/inspection age), and drop the " · " separator entirely when there is no
  // honest claim — never a dangling "summaryLine · data as of ".
  const dateClaim = formatDateLabel(labels.dateLabel, q.asOf);
  // 022: name the pool these rows were ranked from, so the depth behind a short answer is visible.
  // "Nearest N" is load-bearing — it says these are the CLOSEST of that pool, not an arbitrary slice.
  // Only ever rendered from a real ingested count (corpus_meta); an unknown size makes NO claim, so the
  // bundled sample can never imply a full corpus.
  const pool =
    typeof q.corpusSize === "number" && q.corpusSize > 0
      ? `Nearest ${String(count)} · from ${q.corpusSize.toLocaleString("en-GB")} official records`
      : null;
  const summary: CardSpec = {
    key: "summary",
    // 018 P5: a per-workflow glyph on the title; the shared authority (de-duped off every row by
    // query.ts) tagged here as its own line — only when the whole result set truly shares one.
    title: `${labels.glyph} ${String(count)} ${labels.noun}${count > 1 ? "s" : ""} near ${q.query ?? ""}`,
    lines: present([
      q.notice, // #432: first, read before any row
      dateClaim ? `${labels.summaryLine} · ${dateClaim}` : labels.summaryLine,
      pool,
      q.sharedAuthority,
      labels.coverageNote,
    ]),
  };
  // 018 P5: the card TITLE is now the official-source link — drops the separate "[Official page]" row
  // (one destination per card, less clutter). The markdown link renders as an anchor; its text = title.
  const cards: CardSpec[] = q.rows.map((r) => ({
    key: r.id,
    title: `[${r.title}](${r.officialUrl})`,
    lines: [r.line, r.why],
  }));
  return appendDisclaimer(cardsBatch([summary, ...cards]), labels.officialLink, labels.attribution);
}
