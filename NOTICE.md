# Notice

Whiteboard is an Amble extension. The server, scene model, operations, undo history, agent
tools and the panel bridge are original Amble code.

The drawing surface is Excalidraw (MIT, `excalidraw/excalidraw`, `@excalidraw/excalidraw`
0.18.1, Copyright (c) 2020 Excalidraw; full text in `LICENSE-excalidraw`). It is built into
a single frame file by `npm run build:frame` and embedded unmodified in
`client/frame-html.generated.ts`.

The frame bundles Excalidraw's production dependencies (including the lazily loaded Mermaid
importer and its dependencies) and eight font families, all inlined so the frame works offline.
`THIRD_PARTY_NOTICES.md` lists every package that is actually inside the built frame with its
version, licence and licence text, and quotes each font's own licence text. It is generated:

```
npm run build:frame      # also records the bundled modules in .frame-modules.txt
npm run notices          # rewrites THIRD_PARTY_NOTICES.md
```

Regenerate both whenever the Excalidraw version or the bundle changes. The CJK font Xiaolai is
not bundled.

Resolved font questions:

- Liberation Sans is no longer bundled. The copy Excalidraw ships is version 1.05 (Ascender
  Corporation, 2009), which is Liberation 1.x under GPLv2 with a font exception; only Liberation
  2.x is SIL OFL 1.1. Text in that family now falls back to the system sans font.
- Excalifont is made by the Excalidraw team and ships in the MIT-licensed `excalidraw/excalidraw`
  repository. The font files embed only "Copyright (c) 2024 by Excalidraw. All rights reserved."
  and no separate licence. It is redistributed on the basis of the repository licence. Excalidraw
  publishes no separate font licence, so ask the Excalidraw team if you need written confirmation.

Remaining item:

- Radix UI packages and `fastdom` declare MIT in `package.json` but ship no licence file, so their
  copyright lines could not be read from the packages.
