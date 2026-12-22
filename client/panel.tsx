import { useWorkspace, type PluginWorkspacePanelProps } from "@amble/plugin/client";
import { createElement, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { BRIDGE, isFrameMessage, type PanelMessage } from "../shared/bridge";
import type { Scene, SceneSnapshot } from "../shared/scene";
import { FRAME_HTML } from "./frame-html.generated";
import { useWhiteboardRpc } from "./rpc";

type PanelProps = Omit<PluginWorkspacePanelProps, "params" | "revision" | "tab">;

const luminance = (hex: string) => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 1;
  const n = parseInt(m[1], 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};

export function WhiteboardPanel(props: PanelProps) {
  const workspace = useWorkspace(props.workspaceId, (item) => ({ projectId: item.projectId, archivingAt: item.archivingAt }));
  const c = props.theme.colors;
  if (!workspace || workspace.archivingAt) {
    return <View style={{ flex: 1, padding: 16, backgroundColor: c.surface0 }}><Text style={{ color: c.foregroundMuted }}>Select a workspace to use the whiteboard.</Text></View>;
  }
  return <Board key={JSON.stringify([props.host.id, workspace.projectId, props.workspaceId])} {...props} projectId={workspace.projectId} />;
}

interface FrameEl { contentWindow: { postMessage(message: unknown, target: string): void } | null }

function Board({ theme, layout, workspaceId, projectId }: PanelProps & { projectId: string }) {
  const c = theme.colors;
  const rpc = useWhiteboardRpc();
  const latestRpc = useRef(rpc);
  latestRpc.current = rpc;
  const scope = useMemo(() => ({ projectId, workspaceId }), [projectId, workspaceId]);
  const frame = useRef<FrameEl | null>(null);
  const ready = useRef(false);
  const snapshot = useRef<SceneSnapshot | null>(null);
  const sent = useRef(0);
  const saving = useRef<Promise<void>>(Promise.resolve());
  const busy = useRef(0);
  const [state, setState] = useState<{ canUndo: boolean; canRedo: boolean; error: string | null }>({ canUndo: false, canRedo: false, error: null });
  const dark = luminance(c.surface0) < 0.5;
  const visible = layout.visible !== false;

  const push = useCallback((snap: SceneSnapshot) => {
    snapshot.current = snap;
    setState((s) => ({ ...s, canUndo: snap.canUndo, canRedo: snap.canRedo }));
    if (!ready.current || sent.current === snap.revision) return;
    sent.current = snap.revision;
    const message: PanelMessage = { channel: BRIDGE, type: "scene", revision: snap.revision, scene: snap.scene, dark };
    frame.current?.contentWindow?.postMessage(message, "*");
  }, [dark]);

  const run = useCallback((fn: () => Promise<SceneSnapshot>) => {
    busy.current += 1;
    saving.current = saving.current.then(async () => {
      try {
        const next = await fn();
        // A panel edit is already on screen; only history flags change. Undo and redo redraw.
        setState((s) => ({ ...s, error: null }));
        push(next);
      } catch (e) {
        setState((s) => ({ ...s, error: e instanceof Error ? e.message.split(":")[0].slice(0, 60) : "WHITEBOARD_ERROR" }));
        try { push(await latestRpc.current.get(scope)); } catch { /* keep the error */ }
      } finally { busy.current -= 1; }
    });
  }, [push, scope]);

  useEffect(() => {
    const receive = (event: { source: unknown; data: unknown }) => {
      if (!frame.current || event.source !== frame.current.contentWindow || !isFrameMessage(event.data)) return;
      if (event.data.type === "ready") {
        ready.current = true;
        sent.current = 0;
        void latestRpc.current.get(scope).then(push, (e) => setState((s) => ({ ...s, error: String(e).slice(0, 60) })));
        return;
      }
      const scene: Scene = event.data.scene;
      run(async () => {
        const base = snapshot.current?.revision ?? (await latestRpc.current.get(scope)).revision;
        const next = await latestRpc.current.apply({ ...scope, expectedRevision: base, operation: { type: "replace_scene", scene } });
        // The frame already shows this drawing; do not send it back.
        sent.current = next.revision;
        return next;
      });
    };
    const target = globalThis as unknown as { addEventListener(t: "message", l: typeof receive): void; removeEventListener(t: "message", l: typeof receive): void };
    target.addEventListener("message", receive);
    // Agent edits arrive by polling; a poll never runs while this panel is saving.
    const timer = setInterval(() => {
      if (!visible || busy.current > 0 || !ready.current) return;
      void latestRpc.current.get(scope).then((s) => { if (busy.current === 0) push(s); }, () => undefined);
    }, 2_500);
    return () => { clearInterval(timer); target.removeEventListener("message", receive); };
  }, [push, run, scope, visible]);

  const history = (kind: "undo" | "redo") => run(async () => {
    const base = snapshot.current?.revision ?? (await latestRpc.current.get(scope)).revision;
    return latestRpc.current[kind]({ ...scope, expectedRevision: base });
  });

  const button = (label: string, enabled: boolean, onPress: () => void) => (
    <Pressable accessibilityRole="button" disabled={!enabled} onPress={onPress} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: c.surface2, opacity: enabled ? 1 : 0.4 }}>
      <Text style={{ color: c.foreground, fontSize: 12 }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.surface0 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 8, borderBottomWidth: 1, borderBottomColor: c.border }}>
        {button("Undo", state.canUndo, () => history("undo"))}
        {button("Redo", state.canRedo, () => history("redo"))}
        {state.error ? <Text accessibilityRole="alert" style={{ color: c.statusDanger, fontSize: 12 }}>{state.error}</Text> : null}
      </View>
      {createElement("iframe", {
        ref: frame,
        title: "Whiteboard",
        srcDoc: FRAME_HTML,
        // Scripts only. No same-origin, so the drawing cannot reach the app, its storage or its session.
        sandbox: "allow-scripts allow-downloads allow-modals allow-forms",
        style: { border: 0, width: "100%", height: "100%", flexGrow: 1 },
      })}
    </View>
  );
}
