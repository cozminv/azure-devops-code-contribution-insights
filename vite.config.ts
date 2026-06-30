import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(
  readFileSync(resolve(rootDir, "vss-extension.json"), "utf-8"),
) as { version: string };

export default defineConfig({
  plugins: [
    react(),
    {
      name: "ado-sdk-script",
      transformIndexHtml(html) {
        return html.replace(
          "<head>",
          '<head>\n    <script src="../../lib/SDK.min.js"></script>',
        );
      },
    },
  ],
  base: "./",
  root: resolve(rootDir, "src/hub"),
  define: {
    __EXTENSION_VERSION__: JSON.stringify(manifest.version),
  },
  build: {
    outDir: resolve(rootDir, "dist/hub"),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        entryFileNames: "insights.js",
        assetFileNames: "assets/[name][extname]",
      },
    },
  },
});
