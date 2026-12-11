import { describe, it, expect } from "vitest";
import { A2UIMessageBatchSchema } from "../src/agent/contract";

describe("A2UI batch contract — custom rejection messages", () => {
  // The schema's custom messages must reach the caller; if zod ignored the option that carries
  // them, a rejection would only say "Invalid input". Issues can nest under union issues, so the
  // whole issue tree is searched.
  const issueText = (batch: unknown) =>
    JSON.stringify(A2UIMessageBatchSchema.safeParse(batch).error?.issues ?? []);

  it("names the rule when a component names no type", () => {
    const batch = [
      { surfaceUpdate: { surfaceId: "main", components: [{ id: "x", component: {} }] } },
    ];
    expect(issueText(batch)).toContain("component must name exactly one A2UI type");
  });

  it("names the rule when a Card uses `children`", () => {
    const batch = [
      {
        surfaceUpdate: {
          surfaceId: "main",
          components: [
            { id: "card", component: { Card: { children: { explicitList: ["x"] } } } },
          ],
        },
      },
    ];
    expect(issueText(batch)).toContain(
      "Card requires a single `child` (a component id string), not `children`"
    );
  });

  it("names the rule when the component tree has a cycle", () => {
    const batch = [
      {
        surfaceUpdate: {
          surfaceId: "main",
          components: [{ id: "root", component: { Card: { child: "root" } } }],
        },
      },
    ];
    expect(issueText(batch)).toContain(
      "circular component reference — the component tree must be acyclic"
    );
  });
});
