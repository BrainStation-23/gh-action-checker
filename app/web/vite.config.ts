import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const API = process.env.API ?? "http://127.0.0.1:8770";

export default defineConfig({
  plugins: [react()],
  build: { assetsInlineLimit: 0, target: "es2023" },
  server: { host: "127.0.0.1", port: 8772, fs: { allow: ["../.."] }, proxy: { "/api": API, "/stacks": API } },
});
