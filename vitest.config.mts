import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // Base en memoria: las pruebas no dependen de la red ni dejan archivos.
  test: { env: { TURSO_DATABASE_URL: ":memory:" } },
});
