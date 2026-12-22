# Notice

Whiteboard is an Amble extension. The server, scene model, operations, undo history, agent
tools and the panel bridge are original Amble code.

The drawing surface is Excalidraw (MIT, `excalidraw/excalidraw`, `@excalidraw/excalidraw`
0.18.1, Copyright (c) 2020 Excalidraw; full text in `LICENSE-excalidraw`). It is built into
a single frame file by `npm run build:frame` and embedded unmodified in
`client/frame-html.generated.ts`. Excalidraw's own third-party licences ship inside that
bundle's dependencies; regenerate a full notice list before a release.
