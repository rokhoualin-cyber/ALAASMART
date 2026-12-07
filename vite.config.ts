import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

/**
 * The uploaded repository was flattened into its root directory.
 * Resolve the original @/ and relative module paths by their unique
 * root-level filename while keeping the original source files untouched.
 */
function flattenedImportResolver(): Plugin {
  const extensions = [".tsx", ".ts", ".jsx", ".js", ".json", ".css", ".svg"];
  return {
    name: "alaasmart-flattened-import-resolver",
    enforce: "pre",
    resolveId(source, importer) {
      if (!source.startsWith("@/") && !source.startsWith("./") && !source.startsWith("../")) {
        return null;
      }
      if (importer && !importer.startsWith(projectRoot)) return null;

      const requested = source.startsWith("@/") ? source.slice(2) : source;
      const base = path.basename(requested);
      const candidates = path.extname(base)
        ? [base]
        : extensions.map((extension) => base + extension);

      for (const candidate of candidates) {
        const absolute = path.join(projectRoot, candidate);
        if (fs.existsSync(absolute) && fs.statSync(absolute).isFile()) return absolute;
      }

      const folderIndex = path.join(projectRoot, base, "index.tsx");
      if (fs.existsSync(folderIndex)) return folderIndex;
      return null;
    },
  };
}

export default defineConfig({
  plugins: [
    flattenedImportResolver(),
    react(),
    svgr({
      svgrOptions: {
        icon: true,
        exportType: "named",
        namedExport: "ReactComponent",
      },
    }),
  ],
  resolve: {
    alias: {
      "@": projectRoot,
    },
  },
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-dom/client",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
    ],
  },
});