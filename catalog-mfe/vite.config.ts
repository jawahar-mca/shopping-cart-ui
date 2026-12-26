import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import federation from "@originjs/vite-plugin-federation";

export default defineConfig({
  base: process.env.VITE_BASE_PATH
    ? `${process.env.VITE_BASE_PATH}mfe/catalog/`
    : "/",
  plugins: [
    react(),
    federation({
      name: "catalog",
      filename: "remoteEntry.js",
      exposes: {
        "./CatalogApp": "./src/CatalogApp.tsx",
      },
      shared: ["react", "react-dom"],
    }),
  ],
  server: { port: 5171, strictPort: true, cors: true },
  preview: { port: 5171, strictPort: true, cors: true },
  build: {
    modulePreload: false,
    target: "esnext",
    minify: false,
    cssCodeSplit: false,
  },
});
