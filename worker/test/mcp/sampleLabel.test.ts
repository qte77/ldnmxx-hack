// #426: an MCP client only sees the tool description and the answer. A use case marked `sampleData` must
// say in both that its records are made up, so nobody mistakes a sample row for a real register check.
import { describe, it, expect } from "vitest";
import serverCard from "../../../ui/public/.well-known/mcp/server-card.json";
import { handleMcp } from "../../src/mcp/dispatch";
import { mcpTools, toolName } from "../../src/mcp/tools";
import { usecaseCatalog } from "../../src/usecases";

const served = usecaseCatalog().filter((u) => mcpTools().some((t) => t.name === toolName(u.id)));
const sample = served.filter((u) => u.sampleData === true);
const real = served.filter((u) => u.sampleData !== true);

async function answer(tool: string, prompt: string): Promise<Record<string, unknown>> {
  const request = new Request("https://worker.example/api/mcp", {
    method: "POST",
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: tool, arguments: { prompt } } }),
  });
  const response = await handleMcp(request, {}, {});
  const body: { result?: { content?: { text: string }[] } } = await response.json();
  return JSON.parse(body.result?.content?.[0]?.text ?? "null") as Record<string, unknown>;
}

describe("MCP tools on sample data", () => {
  // Guards the loops below: without this, losing the flag would make them run zero times and pass.
  it("covers the scam check, and only it", () => {
    expect(sample.map((u) => u.id)).toEqual(["sort-my-scam-check"]);
    expect(real).toHaveLength(3);
  });

  it.each(sample)("$id: the description says the records are made up and cannot check a real firm", (u) => {
    const tool = mcpTools().find((t) => t.name === toolName(u.id));
    expect(tool?.description).toMatch(/made-up firms/u);
    expect(tool?.description).toMatch(/cannot check a real firm/u);
    expect(tool?.inputSchema.properties["prompt"]?.description).toMatch(/made-up sample/u);
  });

  it.each(
    sample.flatMap((u) => [
      { id: u.id, kind: "match", prompt: u.example, rows: true },
      { id: u.id, kind: "no match", prompt: "zzzz no such firm", rows: false },
      { id: u.id, kind: "too short", prompt: "a", rows: false },
    ])
  )("$id: the answer carries the label ($kind)", async ({ id, prompt, rows }) => {
    const payload = await answer(toolName(id), prompt);
    expect((payload["rows"] as unknown[]).length > 0).toBe(rows);
    expect(payload["sampleData"]).toBe(true);
    expect(payload["notice"]).toMatch(/made-up firms.*cannot check a real firm/u);
    expect(Object.keys(payload)[0]).toBe("notice"); // read before any row
  });

  it.each(real)("$id: a use case on real register data carries no sample label", async (u) => {
    const payload = await answer(toolName(u.id), u.example);
    expect(payload).not.toHaveProperty("notice");
    expect(payload).not.toHaveProperty("sampleData");
  });
});

describe("the published server card", () => {
  // Sample tools only: the care entry differs from the endpoint until #424 corrects the app's own text.
  it.each(sample)("$id: says the same as the endpoint", (u) => {
    const name = toolName(u.id);
    expect(serverCard.tools.find((t) => t.name === name)).toEqual(mcpTools().find((t) => t.name === name));
  });
});
