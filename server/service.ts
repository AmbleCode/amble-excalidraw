import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { MAX_HISTORY, emptyScene, sceneSchema, type Operation, type Scene, type SceneSnapshot } from "../shared/scene";
import { applyOperation, checkFiles } from "./ops";

interface Stored { revision: number; scene: Scene; past: Scene[]; future: Scene[] }
export interface Scope { projectId: string; workspaceId: string }

export class RevisionConflict extends Error {
  constructor(public readonly current: number) { super(`WHITEBOARD_REVISION_CONFLICT: current revision is ${current}`); }
}
const clone = <T,>(v: T): T => structuredClone(v);

export function createWhiteboardService({ dataDirectory }: { dataDirectory: string }) {
  const cache = new Map<string, Stored>();
  const file = (s: Scope) => path.join(dataDirectory, "boards", `${encodeURIComponent(s.projectId)}__${encodeURIComponent(s.workspaceId)}.json`);

  async function load(s: Scope): Promise<Stored> {
    const key = file(s);
    const hit = cache.get(key);
    if (hit) return hit;
    let stored: Stored;
    try {
      const raw = JSON.parse(await readFile(key, "utf8")) as Stored;
      stored = { revision: raw.revision, scene: sceneSchema.parse(raw.scene), past: raw.past ?? [], future: raw.future ?? [] };
    } catch { stored = { revision: 1, scene: emptyScene(), past: [], future: [] }; }
    cache.set(key, stored);
    return stored;
  }
  async function save(s: Scope, v: Stored) {
    const key = file(s);
    await mkdir(path.dirname(key), { recursive: true });
    const tmp = `${key}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify(v));
    await rename(tmp, key);
  }
  const snap = (v: Stored): SceneSnapshot => ({ revision: v.revision, scene: clone(v.scene), canUndo: v.past.length > 0, canRedo: v.future.length > 0 });
  const check = (v: Stored, rev: number) => { if (rev !== v.revision) throw new RevisionConflict(v.revision); };
  let chain: Promise<unknown> = Promise.resolve();
  const serial = <T,>(fn: () => Promise<T>): Promise<T> => { const r = chain.then(fn, fn); chain = r.catch(() => undefined); return r; };

  return {
    snapshot: (s: Scope) => serial(async () => snap(await load(s))),
    apply: (s: Scope, expected: number, op: Operation) => serial(async () => {
      const v = await load(s); check(v, expected);
      const next = clone(v.scene); applyOperation(next, op);
      // One writer, so deleted-element tombstones only grow the file.
      next.elements = next.elements.filter((e) => !e.isDeleted);
      sceneSchema.parse(next); checkFiles(next);
      v.past.push(v.scene); if (v.past.length > MAX_HISTORY) v.past.shift();
      v.scene = next; v.future = []; v.revision += 1;
      await save(s, v); return snap(v);
    }),
    undo: (s: Scope, expected: number) => serial(async () => {
      const v = await load(s); check(v, expected);
      const prev = v.past.pop(); if (!prev) throw new Error("WHITEBOARD_NOTHING_TO_UNDO");
      v.future.push(v.scene); v.scene = prev; v.revision += 1; await save(s, v); return snap(v);
    }),
    redo: (s: Scope, expected: number) => serial(async () => {
      const v = await load(s); check(v, expected);
      const next = v.future.pop(); if (!next) throw new Error("WHITEBOARD_NOTHING_TO_REDO");
      v.past.push(v.scene); v.scene = next; v.revision += 1; await save(s, v); return snap(v);
    }),
    dispose() { cache.clear(); },
  };
}
export type WhiteboardService = ReturnType<typeof createWhiteboardService>;
