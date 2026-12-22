import type { Scene } from "./scene";

export const BRIDGE = "amble-whiteboard";

/** Messages the drawing frame sends to the panel. */
export type FrameMessage =
  | { channel: typeof BRIDGE; type: "ready" }
  | { channel: typeof BRIDGE; type: "change"; scene: Scene };

/** Messages the panel sends to the drawing frame. */
export type PanelMessage = { channel: typeof BRIDGE; type: "scene"; revision: number; scene: Scene; dark: boolean };

export const isFrameMessage = (v: unknown): v is FrameMessage =>
  !!v && typeof v === "object" && (v as { channel?: unknown }).channel === BRIDGE &&
  ((v as { type?: unknown }).type === "ready" || (v as { type?: unknown }).type === "change");
