import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// 127.0.0.1, not localhost: the backend only listens on IPv4.
const backend = `127.0.0.1:${process.env.BACKEND_PORT ?? "8000"}`;

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Keeps the page's Host, so the backend can check where a same-origin fetch came from.
      "/api": { target: `http://${backend}`, changeOrigin: false },
      "/video.mjpg": `http://${backend}`,
      "/overview.mjpg": `http://${backend}`,
      "/ws": { target: `ws://${backend}`, ws: true },
    },
  },
  // Without css: true, tests see every stylesheet as empty.
  test: { environment: "jsdom", css: true },
});
