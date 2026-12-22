import "@excalidraw/excalidraw/index.css";
import { CaptureUpdateAction, Excalidraw, restoreElements } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { StrictMode, useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { BRIDGE, type PanelMessage } from "../shared/bridge";

const post = (message: Record<string, unknown>) => window.parent.postMessage({ channel: BRIDGE, ...message }, "*");

function App() {
  const api = useRef<ExcalidrawImperativeAPI | null>(null);
  const [dark, setDark] = useState(false);
  // Fingerprint of the last scene the panel and the frame agree on; stops edits echoing back.
  const agreed = useRef("");
  const first = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fingerprint = (elements: readonly { id: string; version: number }[], background: string) =>
    `${background}|${elements.map((e) => `${e.id}:${e.version}`).join(",")}`;

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      const m = event.data as PanelMessage;
      if (event.source !== window.parent || !m || m.channel !== BRIDGE || m.type !== "scene" || !api.current) return;
      setDark(m.dark);
      const elements = restoreElements(m.scene.elements as never, null, { refreshDimensions: true, repairBindings: true });
      agreed.current = fingerprint(elements as never, m.scene.background);
      const files = Object.values(m.scene.files);
      if (files.length) api.current.addFiles(files as never);
      api.current.updateScene({
        elements,
        appState: { viewBackgroundColor: m.scene.background },
        captureUpdate: CaptureUpdateAction.NEVER,
      });
      // Show the whole drawing the first time, so agent work is not left off screen.
      if (first.current) {
        first.current = false;
        if (elements.length) api.current.scrollToContent(elements, { fitToViewport: true, viewportZoomFactor: 0.8 });
      }
    };
    window.addEventListener("message", receive);
    post({ type: "ready" });
    return () => window.removeEventListener("message", receive);
  }, []);

  const onChange = useCallback((elements: readonly { id: string; version: number; fileId?: string | null; isDeleted?: boolean }[], appState: { viewBackgroundColor: string }, files: Record<string, unknown>) => {
    const fp = fingerprint(elements, appState.viewBackgroundColor);
    if (fp === agreed.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const used = new Set(elements.filter((e) => !e.isDeleted && e.fileId).map((e) => e.fileId as string));
      const kept: Record<string, unknown> = {};
      for (const [id, f] of Object.entries(files)) if (used.has(id)) kept[id] = f;
      agreed.current = fp;
      post({ type: "change", scene: { elements, background: appState.viewBackgroundColor, files: kept }});
    }, 600);
  }, []);

  return (
    <Excalidraw
      excalidrawAPI={(a) => { api.current = a; }}
      theme={dark ? "dark" : "light"}
      onChange={onChange as never}
      UIOptions={{ canvasActions: { loadScene: true, saveToActiveFile: false } }}
    />
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
