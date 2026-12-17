import { defineConfig, devices } from "@playwright/test";

// Puerto propio, para no usar la lista de un servidor de desarrollo abierto.
const PORT = 3100;

export default defineConfig({
  testDir: "tests",
  testMatch: "*.e2e.ts",
  // Todas las pruebas comparten la lista en memoria del servidor.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORT}` },
  webServer: {
    command: `npm start -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});
