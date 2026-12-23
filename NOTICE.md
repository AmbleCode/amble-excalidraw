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

Open items before the add-on is made public (found while generating the list, not guessed):

- Excalifont: the font files embed only "Copyright (c) 2024 by Excalidraw. All rights reserved."
  and the npm package ships no font licence file. The licence must be confirmed with Excalidraw.
- Liberation Sans: the font embeds only a pointer to "the license agreement under which you
  accepted" it; the actual licence must be confirmed.
- Radix UI packages and `fastdom` declare MIT in `package.json` but ship no licence file, so their
  copyright lines could not be read from the packages.
