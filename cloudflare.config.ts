import { bindings, defineConfig } from "cf/config";

export default defineConfig(({
  mode, isPreview,
}) => {
  const preview = mode === "preview" || isPreview;
  return {
    worker: {
      name: preview ? "zfb-example-webshop-preview" : "zfb-example-webshop",
      entrypoint: "./dist/_worker.js",
      compatibilityDate: "2026-05-01",
      compatibilityFlags: ["nodejs_compat"],
      workersDev: true,
      previewUrls: true,
      // Domains are managed in the Cloudflare dashboard, not by this deploy token.
      assets: {
        notFoundHandling: "404-page",
      },
      env: {
        ASSETS: bindings.assets(),
        DB: bindings.d1({
          id: preview ? "83cc7647-8543-431c-9cc6-28e9551fc6d9" : "c7596e55-1342-4eeb-a662-e6bd9f0bf720",
        }),
      },
    },
  };
});
