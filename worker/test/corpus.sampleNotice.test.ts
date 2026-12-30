// #432: when the live read fails or is not ready, the answer comes from the small committed sample. The
// web card and the MCP answer must both say so. #424: care answers say pharmacies are not listed.
import { describe, it, expect } from "vitest";
import { queryCorpus } from "../src/corpus/query";
import { buildCorpusCards } from "../src/corpus/render";
import { handleMcp } from "../src/mcp/dispatch";

const NOTICE = /live records are not available.*small set of examples.*do not rely on them/iu;
const row = {
  id: "live-1", name: "Live Place", authority: "Register", why: "listed", officialUrl: "https://example.org/1",
  lastUpdated: "2026-12-01", lat: 51.5, lng: -0.1,
};

// Routed by method shape, like the stub in corpus.test.ts. Test scaffolding only.
function db(opts: { fail?: boolean; unknownPostcode?: boolean }): D1Database {
  const read = <T>(value: T): Promise<T> => (opts.fail ? Promise.reject(new Error("D1 down")) : Promise.resolve(value));
  const all = () => read({ results: [row] });
  return {
    prepare: () => ({
      bind: () => ({ first: () => read(opts.unknownPostcode ? null : { lat: 51.5, lng: -0.1 }), all }),
      first: () => read({ seeded: 1 }),
      all,
    }),
  } as unknown as D1Database;
}

async function mcpAnswer(tool: string, prompt: string, DB: D1Database): Promise<Record<string, unknown>> {
  const request = new Request("https://worker.example/api/mcp", {
    method: "POST",
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: tool, arguments: { prompt } } }),
  });
  const response = await handleMcp(request, { DB }, {});
  const body: { result?: { content?: { text: string }[] } } = await response.json();
  return JSON.parse(body.result?.content?.[0]?.text ?? "null") as Record<string, unknown>;
}

const CORPORA = [
  { corpus: "care", tool: "sort_my_care" },
  { corpus: "wander", tool: "sort_my_wander" },
  { corpus: "food-hygiene", tool: "sort_my_food_hygiene" },
];

describe.each(CORPORA)("$corpus: sample notice", ({ corpus, tool }) => {
  it.each([
    { kind: "rows", prompt: "SW9 9SL" },
    { kind: "a place name", prompt: "near Camden" },
    { kind: "nothing found", prompt: "ZZ9 9ZZ" },
  ])("a failed read is labelled on the card and in the MCP answer ($kind)", async ({ prompt }) => {
    const card = JSON.stringify(buildCorpusCards(await queryCorpus({ prompt, corpus }, { db: db({ fail: true }) })));
    expect(card).toMatch(NOTICE);

    const answer = await mcpAnswer(tool, prompt, db({ fail: true }));
    expect(answer["sampleData"]).toBe(true);
    expect(answer["notice"]).toMatch(NOTICE);
    expect(Object.keys(answer)[0]).toBe("notice"); // read before any row
  });

  it.each([
    { kind: "rows", unknownPostcode: false },
    { kind: "nothing found", unknownPostcode: true },
  ])("a live answer never mentions a sample ($kind)", async ({ unknownPostcode }) => {
    const card = JSON.stringify(
      buildCorpusCards(await queryCorpus({ prompt: "SW9 9SL", corpus }, { db: db({ unknownPostcode }) }))
    );
    expect(card).not.toMatch(NOTICE);
    expect(card).not.toMatch(/sample/iu);

    const answer = await mcpAnswer(tool, "SW9 9SL", db({ unknownPostcode }));
    expect(answer).not.toHaveProperty("notice");
    expect(answer).not.toHaveProperty("sampleData");
  });
});

// The sample knows about ten postcodes, so in an outage most real ones miss: that is not "none nearby".
it.each(CORPORA)("$corpus: a failed read never claims that nothing is nearby", async ({ corpus }) => {
  const q = await queryCorpus({ prompt: "SW1A 1AA", corpus }, { db: db({ fail: true }) });
  expect(q.rows).toEqual([]);
  const card = JSON.stringify(buildCorpusCards(q));
  expect(card).toContain("Could not check near SW1A 1AA");
  expect(card).not.toMatch(/nothing found|no \w+ found/iu);
});

describe("care: pharmacy question", () => {
  it("says so even before a location is given", async () => {
    const q = await queryCorpus({ prompt: "where is a pharmacy", corpus: "care" }, { db: db({}) });
    expect(q.query).toBeNull();
    expect(JSON.stringify(buildCorpusCards(q))).toContain("Community pharmacies are not listed");
  });

  it.each([
    { kind: "live, services nearby", opts: {} },
    { kind: "live, nothing found", opts: { unknownPostcode: true } },
    { kind: "sample", opts: { fail: true } },
  ])("says pharmacies are not listed and links the NHS search ($kind)", async ({ opts }) => {
    const q = await queryCorpus({ prompt: "pharmacy near E8 3GT", corpus: "care" }, { db: db(opts) });
    const card = JSON.stringify(buildCorpusCards(q));
    expect(card).toContain("Community pharmacies are not listed");
    expect(card).toContain("https://www.nhs.uk/service-search");
    expect(q.rows.filter((r) => /pharmac/iu.test(r.title))).toEqual([]);

    const answer = await mcpAnswer("sort_my_care", "pharmacy near E8 3GT", db(opts));
    expect(JSON.stringify(answer)).toContain("Community pharmacies are not listed");
  });
});
