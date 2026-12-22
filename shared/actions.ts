import { defineRpc } from "@amble/plugin";
import { z } from "zod";
import { MAX_ELEMENTS, operationSchema, snapshotSchema } from "./scene";

export const scopeSchema = z.strictObject({
  projectId: z.string().min(1).max(200),
  workspaceId: z.string().min(1).max(200),
});

const agentOperation = z.looseObject({ type: z.string() });
const rev = z.number().int().min(1);

export const getWhiteboard = defineRpc({
  name: "get_whiteboard",
  input: scopeSchema,
  output: snapshotSchema,
  agent: {
    title: "Inspect the whiteboard",
    description: `Read the shared Excalidraw board for this workspace: revision, background colour and every element (rectangle, ellipse, diamond, text, arrow, line, image) with its id, position (x right, y down, in pixels), size and text. Use the revision for edits. A board holds up to ${MAX_ELEMENTS} elements.`,
  },
});

export const applyWhiteboardEdit = defineRpc({
  name: "apply_whiteboard_edit",
  input: scopeSchema.extend({ expectedRevision: rev, operation: operationSchema }).strict(),
  output: snapshotSchema,
  agent: {
    title: "Draw on the whiteboard",
    description:
      "Apply one edit to the shared board; supply the revision from get_whiteboard. Operations: add_elements{elements:[{type:rectangle|ellipse|diamond,x,y,width,height,label?}|{type:text,x,y,text,fontSize?}|{type:arrow|line,x,y,points:[[0,0],[dx,dy]],endArrowhead?}]} (all accept strokeColor, backgroundColor, strokeWidth, strokeStyle, roughness, opacity and an optional id); connect{fromId,toId,label?} draws an arrow bound to two existing shapes so it follows them; update_elements{updates:[{id,x?,y?,width?,height?,text?,...style}]}; remove_elements{ids}; set_background{color}; clear{}; replace_scene{scene:{elements,background,files}} with raw Excalidraw JSON. Lay out shapes about 40px apart; a typical box is 160x80. Edits share undo history with the panel. On a revision conflict, read the board again.",
    inputSchema: scopeSchema.extend({ expectedRevision: rev, operation: agentOperation }).strict(),
  },
});

export const undoWhiteboardEdit = defineRpc({
  name: "undo_whiteboard_edit",
  input: scopeSchema.extend({ expectedRevision: rev }).strict(),
  output: snapshotSchema,
  agent: { title: "Undo the last whiteboard edit", description: "Undo one edit in the shared board history (panel and agent edits share it). Supply the current revision." },
});

export const redoWhiteboardEdit = defineRpc({
  name: "redo_whiteboard_edit",
  input: scopeSchema.extend({ expectedRevision: rev }).strict(),
  output: snapshotSchema,
  agent: { title: "Redo the next whiteboard edit", description: "Redo one undone edit in the shared board history. Supply the current revision." },
});
