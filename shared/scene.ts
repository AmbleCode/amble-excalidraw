import { z } from "zod";

export const MAX_ELEMENTS = 5_000;
export const MAX_HISTORY = 100;
export const MAX_FILES_BYTES = 8 * 1024 * 1024;

export const SHAPES = ["rectangle", "ellipse", "diamond"] as const;
export const ARROWHEADS = ["arrow", "triangle", "bar", "dot"] as const;

/** One stored Excalidraw element. Excalidraw's own `restore` fills anything a writer omits. */
export const elementSchema = z.looseObject({
  id: z.string().min(1).max(64),
  type: z.string().min(1).max(32),
  x: z.number(),
  y: z.number(),
  isDeleted: z.boolean().optional(),
});
export type SceneElement = z.infer<typeof elementSchema>;

export const filesSchema = z.record(
  z.string().max(64),
  z.looseObject({ id: z.string().max(64), mimeType: z.string().max(64), dataURL: z.string() }),
);

export const sceneSchema = z.strictObject({
  elements: z.array(elementSchema).max(MAX_ELEMENTS),
  background: z.string().max(32).default("#ffffff"),
  files: filesSchema.default({}),
});
export type Scene = z.infer<typeof sceneSchema>;

export const snapshotSchema = z.strictObject({
  revision: z.number().int().min(1),
  scene: sceneSchema,
  canUndo: z.boolean(),
  canRedo: z.boolean(),
});
export type SceneSnapshot = z.infer<typeof snapshotSchema>;

const color = z.string().max(32);
const style = {
  strokeColor: color.optional(),
  backgroundColor: color.optional(),
  strokeWidth: z.number().min(0).max(16).optional(),
  strokeStyle: z.enum(["solid", "dashed", "dotted"]).optional(),
  roughness: z.number().int().min(0).max(2).optional(),
  opacity: z.number().min(0).max(100).optional(),
};

const shapeInput = z.strictObject({
  id: z.string().min(1).max(64).optional(),
  type: z.enum(SHAPES),
  x: z.number(),
  y: z.number(),
  width: z.number().min(1).max(20_000),
  height: z.number().min(1).max(20_000),
  /** Text shown inside the shape. */
  label: z.string().max(2_000).optional(),
  ...style,
});
const textInput = z.strictObject({
  id: z.string().min(1).max(64).optional(),
  type: z.literal("text"),
  x: z.number(),
  y: z.number(),
  text: z.string().min(1).max(4_000),
  fontSize: z.number().min(8).max(200).optional(),
  ...style,
});
const lineInput = z.strictObject({
  id: z.string().min(1).max(64).optional(),
  type: z.enum(["arrow", "line"]),
  x: z.number(),
  y: z.number(),
  /** Points relative to x,y; the first is 0,0. */
  points: z.array(z.tuple([z.number(), z.number()])).min(2).max(200),
  startArrowhead: z.enum(ARROWHEADS).nullable().optional(),
  endArrowhead: z.enum(ARROWHEADS).nullable().optional(),
  ...style,
});
export const newElementSchema = z.union([shapeInput, textInput, lineInput]);
export type NewElement = z.infer<typeof newElementSchema>;

export const operationSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("add_elements"), elements: z.array(newElementSchema).min(1).max(200) }),
  z.strictObject({
    type: z.literal("connect"),
    fromId: z.string().min(1).max(64),
    toId: z.string().min(1).max(64),
    label: z.string().max(500).optional(),
    endArrowhead: z.enum(ARROWHEADS).nullable().optional(),
    ...style,
  }),
  z.strictObject({
    type: z.literal("update_elements"),
    updates: z
      .array(
        z.strictObject({
          id: z.string().min(1).max(64),
          x: z.number().optional(),
          y: z.number().optional(),
          width: z.number().min(1).max(20_000).optional(),
          height: z.number().min(1).max(20_000).optional(),
          text: z.string().max(4_000).optional(),
          ...style,
        }),
      )
      .min(1)
      .max(500),
  }),
  z.strictObject({ type: z.literal("remove_elements"), ids: z.array(z.string().max(64)).min(1).max(500) }),
  z.strictObject({ type: z.literal("set_background"), color }),
  z.strictObject({ type: z.literal("clear") }),
  /** Raw Excalidraw JSON (from a .excalidraw file). Used by the panel and for imports. */
  z.strictObject({ type: z.literal("replace_scene"), scene: sceneSchema }),
]);
export type Operation = z.infer<typeof operationSchema>;

export const emptyScene = (): Scene => ({ elements: [], background: "#ffffff", files: {} });
