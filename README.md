# Amble Whiteboard (Excalidraw) add-on

![Whiteboard panel](assets/demo/panel.png)

Optional add-on, downloaded on demand. A person draws in a workspace panel and the
workspace's Amble agent draws on the same board through native tools. No second AI chat,
model picker or key.

- One stored board per workspace, one revision counter, one undo history shared by the panel
  and agents. Agent edits work with the panel closed.
- Agent tools (through `list_extensions` / `call_extension`): `get_whiteboard`,
  `apply_whiteboard_edit`, `undo_whiteboard_edit`, `redo_whiteboard_edit`.
- Operations: `add_elements` (rectangle, ellipse, diamond with optional label, text, arrow,
  line), `connect` (bound arrow between two shapes), `update_elements`, `remove_elements`,
  `set_background`, `clear`, `replace_scene` (raw `.excalidraw` JSON).
- The panel hosts Excalidraw in a sandboxed `srcDoc` iframe (scripts only, no same-origin)
  and talks to it by `postMessage` (`shared/bridge.ts`). Panel edits are saved 600 ms after
  the last change as a `replace_scene`; agent edits reach the panel by polling every 2.5 s.

## Develop

```
npm install            # @amble/plugin and @getpaseo/client come from the Amble tree, not npm
npm run typecheck
npm test
npm run build:frame    # rebuild client/frame-html.generated.ts (about 8 MB; fonts are inlined, so the frame works offline)
npm run notices        # rewrite THIRD_PARTY_NOTICES.md from the built frame
```

## Known limits

- Excalidraw's own Ctrl+Z is local to the frame; use the panel's Undo/Redo for the shared history. This is unchanged by the font and notice work.
- Each saved change stores the whole scene; very large image boards (limit 8 MB of images) will feel slow.
- Collaboration, libraries and Mermaid import are not wired.
- Excalidraw's CJK font (Xiaolai) is not bundled; CJK text falls back to the system font.
- Font licence notes (Excalifont basis, Liberation Sans removed) are in `NOTICE.md`.
- Verified in the Amble desktop app 0.2.7 (board renders, panel Undo/Redo, agent tools). The panel needs Amble 0.2.7 or later (it uses the isolated HtmlFrame).
