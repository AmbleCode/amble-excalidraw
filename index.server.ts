import type { PluginServerContext } from "@amble/plugin/server";
import { registerWhiteboardActions } from "./server/actions";
import { createWhiteboardService } from "./server/service";

export default function contribute(server: PluginServerContext) {
  const dataDirectory = server.host?.dataDirectory;
  if (!dataDirectory) throw new Error("WHITEBOARD_STORAGE_UNAVAILABLE");
  const service = createWhiteboardService({ dataDirectory });
  registerWhiteboardActions(server, service);
  return () => service.dispose();
}
