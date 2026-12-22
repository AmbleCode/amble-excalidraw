import type { PluginClientContext } from "@amble/plugin/client";
import { WhiteboardPanel } from "./client/panel";

export default function contribute(client: PluginClientContext) {
  client.addWorkspacePanel({ id: "excalidraw", title: "Whiteboard", icon: "PenTool", context: "workspace", locations: ["workspace", "explorer"], Component: WhiteboardPanel });
  client.addCommandCenterItem({ id: "open-whiteboard", title: "Open whiteboard", keywords: ["whiteboard", "diagram", "excalidraw", "draw", "sketch", "flowchart"], icon: "PenTool", context: "workspace", onSelect({ openPanel }) { openPanel("excalidraw"); } });
  return () => {};
}
