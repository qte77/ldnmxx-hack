// The corpus registry: corpus id -> its records, postcode gazetteer, and presentation labels.
//
// This is the ONLY file a new deterministic corpus usecase touches on the engine side (plus its
// usecases/<id>.json and a UI entry) — the render mode and query exec are already generic, so no
// union, guard, registry-dispatch or interpreter code changes. Static imports are required because
// the Worker bundles JSON at build time.
//
// W6 (#13, ADR 0002) landed the CorpusSource seam (source.ts): a corpus with a `d1View` reads the
// D1 store when a database is bound; the bundled JSON stays as the fallback, and labels stay here
// either way.
import servicesJson from "../../../data/care/services.sample.json";
import postcodesJson from "../../../data/care/postcodes.sample.json";
import wanderPlacesJson from "../../../data/wander/places.sample.json";
import wanderPostcodesJson from "../../../data/wander/postcodes.sample.json";
import foodHygieneJson from "../../../data/food-hygiene/establishments.sample.json";
import foodHygienePostcodesJson from "../../../data/food-hygiene/postcodes.sample.json";
import type { CorpusLabels, CorpusRecord } from "./contract";
import type { Coords } from "../geo";

export interface CorpusDef {
  records: CorpusRecord[];
  postcodes: Record<string, Coords>;
  labels: CorpusLabels;
  // W6 (ADR 0002): the D1 view this corpus reads when a database is bound (worker/migrations/*).
  // Absent ⇒ bundled-only. The bundled sample stays committed as the offline/outage fallback.
  d1View?: string;
}

const corpora: Record<string, CorpusDef> = {
  care: {
    // W6: reads the care_signposts D1 view when env.DB is bound; else the bundled sample below.
    d1View: "care_signposts",
    // No cast: the bundled JSON is structurally CHECKED against CorpusRecord/Coords here, so a
    // malformed sample row is a compile error rather than a silently-asserted shape.
    records: servicesJson,
    postcodes: postcodesJson,
    labels: {
      noun: "service",
      summaryLine: "Nearest public-service signposts",
      // Curated + verified, NEVER generated.
      officialLink: { text: "Search official NHS services", url: "https://www.nhs.uk/service-search" },
      emptyInvalidHint: "Try a London postcode like E8 3GT, or a place like Camden or Hackney.",
      emptyUnknownHint: "Nothing found for that postcode.",
      // Coverage honesty (P3, #424): the CQC directory has no community pharmacies, so a pharmacy
      // question still lands here but is pointed at the official NHS search.
      coverageNote: "Community pharmacies are not listed here. Use the official NHS search to find one.",
      // P3 (#182): the licence obligations for the REAL data this corpus serves (CQC directory,
      // OGL). Non-empty is the cron's swap-gate precondition; rendered on the disclaimer card.
      attribution: [
        "Care locations: using CQC information © Care Quality Commission, licensed under the Open Government Licence v3.0. Ratings are not shown — check each service's official CQC page.",
      ],
      // care's lastUpdated is the CQC directory's "produced on" snapshot date (genuine freshness, one
      // date for the whole pull; the per-location "last checked" lives in `why`) — so "data as of" is
      // honest. (P3 #225)
      dateLabel: "asOf",
      glyph: "🩺",
    },
  },
  wander: {
    // P2 (#182): reads the wander_places D1 view (real NHLE + OS Open Greenspace, filled by the
    // ingest cron) when env.DB is bound; the bundled sample below stays the fallback.
    d1View: "wander_places",
    // Uncast, like `care` above: the bundled JSON is structurally checked against CorpusRecord/Coords,
    // so a malformed sample row is a compile error rather than a silently-asserted shape.
    records: wanderPlacesJson,
    postcodes: wanderPostcodesJson,
    labels: {
      noun: "place",
      summaryLine: "Free places to wander near you",
      // Curated + verified, NEVER generated: Historic England's statutory List is an authoritative,
      // keyless register the user can verify each place against — signpost, not adjudicator.
      officialLink: {
        text: "Historic England — The List",
        url: "https://historicengland.org.uk/listing/the-list/",
      },
      emptyInvalidHint: "Try a London postcode like E8 3GT, or a place like Camden or Hackney.",
      emptyUnknownHint:
        "Nothing found for that postcode — try another one nearby, or search the official list below.",
      // P2 (#182): the licence obligations for the REAL data this corpus serves (data/sources.json
      // redistribute_note — NHLE OGL + OS Open Greenspace OGL). Non-empty is the cron's swap-gate
      // precondition; rendered as caption lines on the disclaimer card.
      attribution: [
        "Listed buildings: © Historic England 2026 (NHLE). Contains Ordnance Survey data © Crown copyright and database right 2026.",
        "Green spaces: contains OS data © Crown copyright and database right 2026 (OS Open Greenspace).",
      ],
      // wander UNIONs NHLE (listing dates ~1949) + greenspace (OS version date); "oldest across shown
      // rows" is usually a heritage listing year — a record's own age, not our freshness — so make NO
      // date claim rather than a misleading one. (P3 #225)
      dateLabel: "omit",
      glyph: "🚶",
    },
  },
  "food-hygiene": {
    // P4 (#182): the register-only proof at scale — FHRS establishments via the daily ingest cron.
    // The bundled sample below is REAL FHRS rows (OGL, redistribute_ok) near the demo postcodes.
    d1View: "food_hygiene",
    records: foodHygieneJson,
    postcodes: foodHygienePostcodesJson,
    labels: {
      noun: "venue",
      summaryLine: "Food hygiene ratings near you",
      // Curated + verified, NEVER generated. Our OWN card style — never the FSA badge graphic
      // (trademark/Brand Standard, see data/sources.json fhrs redistribute_note).
      officialLink: { text: "Search official food hygiene ratings", url: "https://ratings.food.gov.uk/" },
      emptyInvalidHint: "Try a London postcode like SW9 9SL, or a place like Brixton or Peckham.",
      emptyUnknownHint:
        "Nothing found for that postcode — search the official FSA ratings site below.",
      // The licence obligations for the REAL data this corpus serves (FHRS OGL; inspection dates
      // are shown per record). Non-empty is the cron's swap-gate precondition.
      attribution: [
        "Food hygiene ratings: Food Standards Agency data © Crown copyright, licensed under the Open Government Licence v3.0. Ratings can be 6–18 months old — each card shows its inspection date.",
      ],
      // FHRS lastUpdated is the establishment's own inspection (RatingDate), not our ingest freshness —
      // word it "inspected {date}", never "data as of". (P3 #225)
      dateLabel: "inspected",
      glyph: "🍽️",
    },
  },
};

export function getCorpus(id: string): CorpusDef | undefined {
  return corpora[id];
}

// The registered ids — the usecase load-guard validates a stage's `corpus` against these, so an
// authoring typo is a startup error rather than a silently empty batch.
export const corpusIds: string[] = Object.keys(corpora);
