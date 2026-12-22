import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { operationSchema } from "../shared/scene";
import { createWhiteboardService, RevisionConflict } from "./service";

const scope = { projectId: "p", workspaceId: "w" };
const op = (o: unknown) => operationSchema.parse(o);
const make = async () => createWhiteboardService({ dataDirectory: await mkdtemp(path.join(os.tmpdir(), "wb-")) });

describe("whiteboard service", () => {
  it("adds labelled shapes, connects them and removes with their bindings", async () => {
    const svc = await make();
    let s = await svc.snapshot(scope);
    s = await svc.apply(scope, s.revision, op({ type: "add_elements", elements: [
      { id: "a", type: "rectangle", x: 0, y: 0, width: 160, height: 80, label: "API" },
      { id: "b", type: "ellipse", x: 300, y: 0, width: 160, height: 80, label: "DB" },
    ] }));
    expect(s.scene.elements).toHaveLength(4);
    s = await svc.apply(scope, s.revision, op({ type: "connect", fromId: "a", toId: "b", label: "SQL" }));
    const arrow = s.scene.elements.find((e) => e.type === "arrow")!;
    expect((arrow as Record<string, any>).startBinding.elementId).toBe("a");
    expect((s.scene.elements.find((e) => e.id === "a") as Record<string, any>).boundElements.some((b: any) => b.type === "arrow")).toBe(true);
    s = await svc.apply(scope, s.revision, op({ type: "remove_elements", ids: ["a"] }));
    const alive = s.scene.elements.map((e) => e.id);
    expect(alive).not.toContain("a");
    expect(alive).not.toContain(arrow.id);
    expect(alive).toContain("b");
  });

  it("drops deleted elements instead of storing tombstones", async () => {
    const svc = await make();
    let s = await svc.snapshot(scope);
    s = await svc.apply(scope, s.revision, op({ type: "add_elements", elements: [{ id: "a", type: "rectangle", x: 0, y: 0, width: 10, height: 10 }] }));
    s = await svc.apply(scope, s.revision, op({ type: "remove_elements", ids: ["a"] }));
    expect(s.scene.elements).toHaveLength(0);
  });

  it("shares undo and redo and rejects stale revisions", async () => {
    const svc = await make();
    let s = await svc.snapshot(scope);
    s = await svc.apply(scope, s.revision, op({ type: "set_background", color: "#000000" }));
    await expect(svc.apply(scope, 1, op({ type: "clear" }))).rejects.toBeInstanceOf(RevisionConflict);
    s = await svc.undo(scope, s.revision);
    expect(s.scene.background).toBe("#ffffff");
    s = await svc.redo(scope, s.revision);
    expect(s.scene.background).toBe("#000000");
  });

  it("persists across service instances and rejects unknown ids and duplicate ids", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "wb-"));
    const a = createWhiteboardService({ dataDirectory: dir });
    let s = await a.snapshot(scope);
    s = await a.apply(scope, s.revision, op({ type: "add_elements", elements: [{ id: "t", type: "text", x: 1, y: 2, text: "hi" }] }));
    const b = createWhiteboardService({ dataDirectory: dir });
    expect((await b.snapshot(scope)).scene.elements[0].id).toBe("t");
    await expect(b.apply(scope, s.revision, op({ type: "add_elements", elements: [{ id: "t", type: "text", x: 0, y: 0, text: "x" }] }))).rejects.toThrow("WHITEBOARD_DUPLICATE_ID");
    await expect(b.apply(scope, s.revision, op({ type: "remove_elements", ids: ["nope"] }))).rejects.toThrow("WHITEBOARD_UNKNOWN_ELEMENT");
  });
});
