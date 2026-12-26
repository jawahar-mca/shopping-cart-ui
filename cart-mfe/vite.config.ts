import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import federation from "@originjs/vite-plugin-federation";

export default defineConfig({
  base: process.env.VITE_BASE_PATH
    ? `${process.env.VITE_BASE_PATH}mfe/cart/`
    : "/",
  plugins: [
    react(),
    federation({
      name: "cart",
      filename: "remoteEntry.js",
      exposes: {
        "./CartApp": "./src/CartApp.tsx",
      },
      shared: ["react", "react-dom"],
    }),
  ],
  server: { port: 5172, strictPort: true, cors: true },
  preview: { port: 5172, strictPort: true, cors: true },
  build: {
    modulePreload: false,
    target: "esnext",
    minify: false,
    cssCodeSplit: false,
  },
});
