import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const internalRoots = [
  "components/", "contexts/", "pages/", "data/", "services/",
  "lib/", "types/", "db/", "hooks/", "assets/", "styles/",
  "layouts/", "utils/"
];

/**
 * The source upload flattened the original folders into the repository root.
 * Resolve aliases and flattened internal paths to the matching root filename.
 * Original source files are left intact.
 */
function flattenedImportResolver(): Plugin {
  const extensions = [".tsx", ".ts", ".jsx", ".js", ".json", ".css", ".svg"];
  return {
    name: "alaasmart-flattened-import-resolver",
    enforce: "pre",
    resolveId(source, importer) {
      if (importer && (!importer.startsWith(projectRoot) || importer.includes(`${path.sep}node_modules${path.sep}`))) return null;

      let requested: string | null = null;
      if (source.startsWith("@/")) {
        requested = source.slice(2);
      } else if (source.startsWith("./") || source.startsWith("../")) {
        requested = source;
      } else if (internalRoots.some((root) => source.startsWith(root))) {
        requested = source;
      } else if (source.startsWith(projectRoot + path.sep)) {
        requested = path.relative(projectRoot, source);
      }

      if (requested === null) return null;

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