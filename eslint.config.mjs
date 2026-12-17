import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const USE_API_CLIENT = "La interfaz accede a la API solo mediante src/lib/api-client.ts.";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Solo api-client.ts hace pedidos a la API.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/lib/api-client.ts"],
    rules: {
      "no-restricted-globals": ["error", { name: "fetch", message: USE_API_CLIENT }],
      "no-restricted-properties": [
        "error",
        { object: "window", property: "fetch", message: USE_API_CLIENT },
        { object: "globalThis", property: "fetch", message: USE_API_CLIENT },
      ],
    },
  },
  {
    // La interfaz no accede al almacenamiento ni a las rutas del servidor.
    files: ["src/components/**/*.{ts,tsx}", "src/app/**/*.tsx", "src/lib/api-client.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["**/task-store", "**/app/api/**"], message: USE_API_CLIENT }] },
      ],
    },
  },
  globalIgnores([".next/**", "next-env.d.ts"]),
]);
