import react from "@vitejs/plugin-react";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// Excalidraw loads fonts by URL; the sandboxed frame has an opaque origin, so inline the woff2
// files as data URIs (Excalidraw accepts "data:" font uris). Xiaolai (CJK) and Liberation (v1.x, GPL with font exception) are not bundled.
const fontsDir = fileURLToPath(new URL("../node_modules/@excalidraw/excalidraw/dist/prod/fonts/", import.meta.url));
const inlineFonts = () => ({
  name: "amble-inline-excalidraw-fonts",
  transform(code: string, id: string) {
    if (!id.includes("@excalidraw/excalidraw/dist/prod") || !code.includes('"./fonts/')) return null;
    const out = code.replace(/"\.\/fonts\/((?!Xiaolai|Liberation)[^"]+\.woff2)"/g, (whole, rel: string) => {
      const file = fontsDir + rel;
      return existsSync(file) ? `"data:font/woff2;base64,${readFileSync(file).toString("base64")}"` : whole;
    });
    return out === code ? null : { code: out, map: null };
  },
});

// Lists the modules that really end up in the frame; scripts/gen-notices.mjs reads it.
const listModules = () => ({
  name: "amble-list-bundled-modules",
  generateBundle(_options: unknown, bundle: Record<string, { modules?: Record<string, { renderedLength: number }> }>) {
    const ids = new Set<string>();
    for (const chunk of Object.values(bundle)) for (const [id, m] of Object.entries(chunk.modules ?? {})) if (m.renderedLength > 0) ids.add(id);
    writeFileSync(new URL("../.frame-modules.txt", import.meta.url), [...ids].sort().join("\n"));
  },
});

const root = fileURLToPath(new URL("./", import.meta.url));

export default defineConfig({
  root,
  plugins: [inlineFonts(), react(), viteSingleFile(), listModules()],
  define: { "process.env.NODE_ENV": JSON.stringify("production"), "process.env.IS_PREACT": JSON.stringify("false") },
  build: { outDir: "../.frame-build", emptyOutDir: true, target: "es2022", chunkSizeWarningLimit: 10_000 },
});
