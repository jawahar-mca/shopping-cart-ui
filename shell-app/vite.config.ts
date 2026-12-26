import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import federation from "@originjs/vite-plugin-federation";

const basePath = process.env.VITE_BASE_PATH || "/";

const catalogRemote =
  process.env.VITE_CATALOG_REMOTE || "http://localhost:5171/assets/remoteEntry.js";
const cartRemote =
  process.env.VITE_CART_REMOTE || "http://localhost:5172/assets/remoteEntry.js";
const ordersRemote =
  process.env.VITE_ORDERS_REMOTE || "http://localhost:5173/assets/remoteEntry.js";

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    federation({
      name: "shell",
      remotes: {
        catalog: catalogRemote,
        cart: cartRemote,
        orders: ordersRemote,
      },
      shared: ["react", "react-dom"],
    }),
  ],
  server: { port: 5170, strictPort: true },
  preview: { port: 5170, strictPort: true },
  build: {
    modulePreload: false,
    target: "esnext",
    minify: false,
    cssCodeSplit: false,
  },
});
