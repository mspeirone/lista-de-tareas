declare module "swagger-ui-dist/swagger-ui-es-bundle" {
  type Options = {
    url: string;
    domNode: HTMLElement | null;
    defaultModelsExpandDepth?: number;
  };
  export default function SwaggerUI(options: Options): unknown;
}
