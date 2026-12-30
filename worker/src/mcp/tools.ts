// The MCP tool catalog (ADR 0007): one tool per deterministic, corpus/scam-backed usecase.
// The filter is mechanical, not hand-listed — `keywords.length > 0` is the same "auto-routable"
// predicate `shared/usecaseCatalog.ts`'s `routableUsecases()` and `ui/src/screens/Home.tsx`'s
// `ROUTABLE` const already use: sort-my-route / founders-copilot carry no keywords and never appear here.
// A usecase marked `sampleData` is served only with a label (`sampleNotice` below).
import { usecaseCatalog } from "../usecases";

export interface McpToolInputSchema {
  type: "object";
  properties: Record<string, { type: string; description: string }>;
  required: string[];
  additionalProperties: false;
}

export interface McpTool {
  name: string;
  description: string;
  inputSchema: McpToolInputSchema;
}

// Curated per-tool input guidance — like CorpusLabels, reviewed TS, never derived from casually
// authored catalog copy, since an MCP client needs input-SHAPE guidance the human-facing blurb
// doesn't carry (e.g. the scam-check tool takes a firm name/FRN, not a location).
const PROMPT_HINTS: Record<string, string> = {
  "sort-my-care": "A UK postcode or London place name (e.g. 'SW9 9SL' or 'Camden') to find nearby NHS/care services.",
  "sort-my-wander": "A UK postcode or London place name to find nearby parks, green spaces, and heritage sites.",
  "sort-my-food-hygiene": "A UK postcode or London place name to find nearby food hygiene ratings.",
  "sort-my-scam-check": "A firm name, FCA reference number (FRN), or Companies House number to look up in the made-up sample.",
};

// #426: what a client is told when the records are made up, both as the tool description and as the
// `notice` in every answer. The app shows its own label, so the usecase's `blurb` stays as it is.
const SAMPLE_NOTICES: Record<string, string> = {
  "sort-my-scam-check":
    "Demo on made-up firms: shows how a check against the FCA register could work. It cannot check a real firm; use the official FCA register.",
};

// Undefined for real data. A sample usecase without its own wording still gets a label, never none.
export function sampleNotice(usecase: { id: string; sampleData?: boolean }): string | undefined {
  if (usecase.sampleData !== true) return undefined;
  return SAMPLE_NOTICES[usecase.id] ?? "Demo on made-up data. Do not use the answers as facts.";
}

// Tool names are snake_case, mechanically derived from the usecase id (no hand-maintained id list).
export function toolName(id: string): string {
  return id.replaceAll("-", "_");
}

export function usecaseIdForTool(name: string): string {
  return name.replaceAll("_", "-");
}

export function mcpTools(): McpTool[] {
  return usecaseCatalog()
    .filter((u) => u.keywords.length > 0)
    .map((u) => ({
      name: toolName(u.id),
      description: sampleNotice(u) ?? u.blurb,
      inputSchema: {
        type: "object",
        properties: {
          prompt: { type: "string", description: PROMPT_HINTS[u.id] ?? u.example },
        },
        required: ["prompt"],
        additionalProperties: false,
      },
    }));
}
