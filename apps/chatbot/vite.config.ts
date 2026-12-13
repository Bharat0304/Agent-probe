import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The UI is served by the chatbot's own Express server (server/index.ts),
// which mounts Vite in middleware mode during development.
export default defineConfig({
  plugins: [react(), tailwindcss()],
});
