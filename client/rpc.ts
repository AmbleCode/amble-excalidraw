import { useRpc } from "@amble/plugin/client";
import { applyWhiteboardEdit, getWhiteboard, redoWhiteboardEdit, undoWhiteboardEdit } from "../shared/actions";

export function useWhiteboardRpc() {
  return {
    get: useRpc(getWhiteboard),
    apply: useRpc(applyWhiteboardEdit),
    undo: useRpc(undoWhiteboardEdit),
    redo: useRpc(redoWhiteboardEdit),
  };
}
