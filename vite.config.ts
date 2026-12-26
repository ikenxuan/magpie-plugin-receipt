import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root: `${root}web`,
  base: "./",
  publicDir: false,
  plugins: [react(), tailwindcss()],
  appType: "spa",
  server: { host: "127.0.0.1" },
  build: {
    outDir: `${root}dist-web`,
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        chunkFileNames: "chunks/[name]-[hash].js",
        codeSplitting: {
          minShareCount: 1,
          groups: [
            {
              name: "react-vendor",
              test: /node_modules[/\\](?:react|react-dom|scheduler|use-sync-external-store)[/\\]/,
            },
            {
              name: "heroui-vendor",
              test: /node_modules[/\\](?:@heroui|react-aria|react-stately|@internationalized|tailwind-variants|clsx)[/\\]/,
            },
          ],
        },
      },
    },
  },
});
