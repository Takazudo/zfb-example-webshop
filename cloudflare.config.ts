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
      // Keep the existing domain attached until the new address is verified.
      domains: preview ? [] : ["zfb-example-webshop.zudolab.dev", "zfb-example-webshop.takazudomodular.com"],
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
