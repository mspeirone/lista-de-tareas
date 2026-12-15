"use client";

import { useEffect, useRef } from "react";
import "swagger-ui-dist/swagger-ui.css";

export function ApiReference({ specUrl }: { specUrl: string }) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    // Swagger UI usa window: se carga solo en el navegador y solo en esta página.
    void import("swagger-ui-dist/swagger-ui-es-bundle").then(({ default: SwaggerUI }) => {
      if (!active) return;
      SwaggerUI({ url: specUrl, domNode: container.current, defaultModelsExpandDepth: 1 });
    });
    return () => {
      active = false;
    };
  }, [specUrl]);

  return <div ref={container} />;
}
