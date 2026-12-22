import type { PluginServerContext } from "@amble/plugin/server";
import { applyWhiteboardEdit, getWhiteboard, redoWhiteboardEdit, undoWhiteboardEdit } from "../shared/actions";
import type { WhiteboardService } from "./service";

export function registerWhiteboardActions(server: Pick<PluginServerContext, "handle">, service: WhiteboardService): void {
  server.handle(getWhiteboard, (input) => service.snapshot(input));
  server.handle(applyWhiteboardEdit, (input) => service.apply(input, input.expectedRevision, input.operation));
  server.handle(undoWhiteboardEdit, (input) => service.undo(input, input.expectedRevision));
  server.handle(redoWhiteboardEdit, (input) => service.redo(input, input.expectedRevision));
}
