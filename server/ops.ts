import { randomUUID } from "node:crypto";
import { MAX_ELEMENTS, MAX_FILES_BYTES, type NewElement, type Operation, type Scene, type SceneElement } from "../shared/scene";

const nid = () => randomUUID().replace(/-/g, "").slice(0, 21);
const seed = () => Math.floor(Math.random() * 2 ** 31);

type Shape = Extract<NewElement, { type: "rectangle" | "ellipse" | "diamond" }>;
const defaults = (extra: Record<string, unknown>) => ({
  angle: 0,
  strokeColor: "#1e1e1e",
  backgroundColor: "transparent",
  fillStyle: "solid",
  strokeWidth: 2,
  strokeStyle: "solid",
  roughness: 1,
  opacity: 100,
  groupIds: [],
  frameId: null,
  roundness: null,
  seed: seed(),
  version: 1,
  versionNonce: seed(),
  isDeleted: false,
  boundElements: null,
  updated: Date.now(),
  link: null,
  locked: false,
  ...extra,
});

const pickStyle = (o: Record<string, unknown>) => {
  const out: Record<string, unknown> = {};
  for (const k of ["strokeColor", "backgroundColor", "strokeWidth", "strokeStyle", "roughness", "opacity"]) {
    if (o[k] !== undefined) out[k] = o[k];
  }
  return out;
};

/** Rough text metrics for Excalidraw's default font; Excalidraw re-measures on load. */
export function measureText(text: string, fontSize: number) {
  const lines = text.split("\n");
  return {
    width: Math.max(10, Math.ceil(Math.max(...lines.map((l) => l.length)) * fontSize * 0.6)),
    height: Math.ceil(lines.length * fontSize * 1.25),
  };
}

function textElement(id: string, x: number, y: number, text: string, fontSize: number, extra: Record<string, unknown> = {}): SceneElement {
  const m = measureText(text, fontSize);
  return defaults({
    id, type: "text", x, y, width: m.width, height: m.height, text, originalText: text, fontSize,
    fontFamily: 5, textAlign: "left", verticalAlign: "top", containerId: null, autoResize: true, lineHeight: 1.25,
    ...extra,
  }) as unknown as SceneElement;
}

function create(el: NewElement, existing: Set<string>): SceneElement[] {
  const id = el.id ?? nid();
  if (existing.has(id)) throw new Error(`WHITEBOARD_DUPLICATE_ID: ${id}`);
  existing.add(id);
  if (el.type === "text") {
    return [textElement(id, el.x, el.y, el.text, el.fontSize ?? 20, pickStyle(el))];
  }
  if (el.type === "arrow" || el.type === "line") {
    const xs = el.points.map((p) => p[0]);
    const ys = el.points.map((p) => p[1]);
    return [defaults({
      id, type: el.type, x: el.x, y: el.y,
      width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys),
      points: el.points, lastCommittedPoint: null, startBinding: null, endBinding: null,
      startArrowhead: el.startArrowhead ?? null,
      endArrowhead: el.endArrowhead ?? (el.type === "arrow" ? "arrow" : null),
      roundness: { type: 2 }, ...pickStyle(el),
    }) as unknown as SceneElement];
  }
  const sh = el as Shape;
  const shape = defaults({
    id, type: sh.type, x: sh.x, y: sh.y, width: sh.width, height: sh.height,
    roundness: sh.type === "rectangle" ? { type: 3 } : sh.type === "diamond" ? { type: 2 } : null,
    ...pickStyle(sh),
  }) as unknown as SceneElement;
  if (!sh.label) return [shape];
  const tid = nid();
  const fontSize = 20;
  const m = measureText(sh.label, fontSize);
  shape.boundElements = [{ id: tid, type: "text" }];
  const label = textElement(tid, sh.x + (sh.width - m.width) / 2, sh.y + (sh.height - m.height) / 2, sh.label, fontSize, {
    containerId: id, textAlign: "center", verticalAlign: "middle",
  });
  return [shape, label];
}

const live = (s: Scene) => s.elements.filter((e) => !e.isDeleted);
function find(s: Scene, id: string): SceneElement {
  const e = s.elements.find((x) => x.id === id && !x.isDeleted);
  if (!e) throw new Error(`WHITEBOARD_UNKNOWN_ELEMENT: ${id}`);
  return e;
}
const bump = (e: SceneElement) => {
  (e as Record<string, unknown>).version = Number((e as Record<string, unknown>).version ?? 1) + 1;
  (e as Record<string, unknown>).versionNonce = seed();
  (e as Record<string, unknown>).updated = Date.now();
};
const num = (e: SceneElement, k: string) => Number((e as Record<string, unknown>)[k] ?? 0);

/** Edge point of a box towards a target centre. */
function edge(e: SceneElement, toward: [number, number]): [number, number] {
  const cx = e.x + num(e, "width") / 2, cy = e.y + num(e, "height") / 2;
  const dx = toward[0] - cx, dy = toward[1] - cy;
  if (dx === 0 && dy === 0) return [cx, cy];
  const hw = num(e, "width") / 2 || 1, hh = num(e, "height") / 2 || 1;
  const t = 1 / Math.max(Math.abs(dx) / hw, Math.abs(dy) / hh);
  return [cx + dx * t, cy + dy * t];
}

/** Pure edit. Mutates a clone made by the caller. */
export function applyOperation(scene: Scene, op: Operation): void {
  switch (op.type) {
    case "add_elements": {
      const ids = new Set(scene.elements.map((e) => e.id));
      const added = op.elements.flatMap((el) => create(el, ids));
      if (live(scene).length + added.length > MAX_ELEMENTS) throw new Error("WHITEBOARD_TOO_MANY_ELEMENTS");
      scene.elements.push(...added);
      return;
    }
    case "connect": {
      const a = find(scene, op.fromId), b = find(scene, op.toId);
      const ac: [number, number] = [a.x + num(a, "width") / 2, a.y + num(a, "height") / 2];
      const bc: [number, number] = [b.x + num(b, "width") / 2, b.y + num(b, "height") / 2];
      const p = edge(a, bc), q = edge(b, ac);
      const id = nid();
      const arrow = defaults({
        id, type: "arrow", x: p[0], y: p[1], width: Math.abs(q[0] - p[0]), height: Math.abs(q[1] - p[1]),
        points: [[0, 0], [q[0] - p[0], q[1] - p[1]]], lastCommittedPoint: null,
        startBinding: { elementId: a.id, focus: 0, gap: 1 }, endBinding: { elementId: b.id, focus: 0, gap: 1 },
        startArrowhead: null, endArrowhead: op.endArrowhead === undefined ? "arrow" : op.endArrowhead,
        roundness: { type: 2 }, ...pickStyle(op),
      }) as unknown as SceneElement;
      const out: SceneElement[] = [arrow];
      const bind = (t: SceneElement, who: string) => {
        const list = ((t as Record<string, unknown>).boundElements as { id: string; type: string }[] | null) ?? [];
        (t as Record<string, unknown>).boundElements = [...list, { id: who, type: "arrow" }];
        bump(t);
      };
      bind(a, id); bind(b, id);
      if (op.label) {
        const tid = nid();
        const m = measureText(op.label, 16);
        (arrow as Record<string, unknown>).boundElements = [{ id: tid, type: "text" }];
        out.push(textElement(tid, (p[0] + q[0]) / 2 - m.width / 2, (p[1] + q[1]) / 2 - m.height / 2, op.label, 16, { containerId: id, textAlign: "center", verticalAlign: "middle" }));
      }
      if (live(scene).length + out.length > MAX_ELEMENTS) throw new Error("WHITEBOARD_TOO_MANY_ELEMENTS");
      scene.elements.push(...out);
      return;
    }
    case "update_elements": {
      for (const u of op.updates) {
        const e = find(scene, u.id);
        const { id: _id, text, ...patch } = u;
        for (const [k, v] of Object.entries(patch)) if (v !== undefined) (e as Record<string, unknown>)[k] = v;
        if (text !== undefined) {
          if (e.type !== "text") throw new Error(`WHITEBOARD_NOT_TEXT: ${u.id}`);
          Object.assign(e, { text, originalText: text }, measureText(text, num(e, "fontSize") || 20));
        }
        bump(e);
      }
      return;
    }
    case "remove_elements": {
      const dead = new Set(op.ids);
      for (const id of op.ids) find(scene, id);
      // Bound labels and arrows go with their container so nothing dangles.
      for (const e of scene.elements) {
        const r = e as Record<string, unknown>;
        if (r.containerId && dead.has(r.containerId as string)) dead.add(e.id);
        const sb = r.startBinding as { elementId: string } | null, eb = r.endBinding as { elementId: string } | null;
        if ((sb && dead.has(sb.elementId)) || (eb && dead.has(eb.elementId))) dead.add(e.id);
      }
      for (const e of scene.elements) {
        if (dead.has(e.id) && !e.isDeleted) { e.isDeleted = true; bump(e); }
        else if (!dead.has(e.id)) {
          const r = e as Record<string, unknown>;
          const bound = r.boundElements as { id: string }[] | null;
          if (bound?.some((b) => dead.has(b.id))) { r.boundElements = bound.filter((b) => !dead.has(b.id)); bump(e); }
        }
      }
      return;
    }
    case "set_background": scene.background = op.color; return;
    case "clear": scene.elements = []; return;
    case "replace_scene": scene.elements = op.scene.elements; scene.background = op.scene.background; scene.files = op.scene.files; return;
  }
}

export function checkFiles(scene: Scene): void {
  let n = 0;
  for (const f of Object.values(scene.files)) n += f.dataURL.length;
  if (n > MAX_FILES_BYTES) throw new Error("WHITEBOARD_FILES_TOO_LARGE");
}
