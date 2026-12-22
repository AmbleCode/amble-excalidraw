import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const root = fileURLToPath(new URL("./", import.meta.url));

export default defineConfig({
  root,
  plugins: [react(), viteSingleFile()],
  define: { "process.env.NODE_ENV": JSON.stringify("production"), "process.env.IS_PREACT": JSON.stringify("false") },
  build: { outDir: "../.frame-build", emptyOutDir: true, target: "es2022", chunkSizeWarningLimit: 10_000 },
});
