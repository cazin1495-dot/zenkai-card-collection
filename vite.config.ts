import { mergeConfig } from "vite";
// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { defineConfig as defineViteConfig, type Plugin } from "vite";

const lovableConfig = defineConfig({
  vite: {
    resolve: {
      tsconfigPaths: true,
    },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});

// Vite 8 resolves TypeScript paths natively.
// Keep all Lovable plugins except the redundant path resolver.
// Remove the redundant legacy option without changing Nitro chunking.
const nitroOutputCompatibility: Plugin = {
  name: "zenkai-nitro-output-compatibility",
  apply: "build",
  enforce: "post",
  configEnvironment: {
    order: "post",
    handler(name, config) {
      if (name !== "nitro") return;

      for (const options of [
        config.build?.rolldownOptions,
        config.build?.rollupOptions,
      ]) {
        const outputs = Array.isArray(options?.output)
          ? options.output
          : [options?.output];

        for (const output of outputs) {
          if (
            output &&
            "codeSplitting" in output &&
            output.codeSplitting !== undefined &&
            output.inlineDynamicImports === false
          ) {
            delete output.inlineDynamicImports;
          }
        }
      }
    },
  },
};

const baseConfig = defineViteConfig(async (env) => {
  const config = await (
    typeof lovableConfig === "function"
      ? lovableConfig(env)
      : lovableConfig
  );

  return {
    ...config,
    plugins: [...(config.plugins ?? []), nitroOutputCompatibility].filter(
      (plugin) =>
        !(
          plugin &&
          typeof plugin === "object" &&
          "name" in plugin &&
          plugin.name === "vite-tsconfig-paths"
        ),
    ),
  };
});


// ZENKAI - Actualisation automatique en developpement.
const codespaceHost = (port: number) =>
  process.env["CODESPACE_NAME"]
    ? `${process.env["CODESPACE_NAME"]}-${port}.${process.env["GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN"] || "app.github.dev"}`
    : undefined;

const zenkaiDevReload: Plugin = {
  name: "zenkai-dev-auto-reload",
  apply: "serve",

  configureServer(server) {
    let timer: ReturnType<typeof setTimeout>;

    server.watcher.on("all", (event, file) => {
      if (!["add", "change", "unlink"].includes(event)) return;

      const path = file.replace(/\\/g, "/");

      const catalogue =
        /\/src\/lib\/(duo-cards|cards|cards\.functions|queries)\.ts$/.test(path);

      const artwork =
        /\/public\/.*\.(webp|png|jpg|jpeg|svg|avif|gif)$/i.test(path);

      if (!catalogue && !artwork) return;

      clearTimeout(timer);

      timer = setTimeout(() => {
        server.ws.send({
          type: "full-reload",
          path: "*",
        });

        console.log("[ZENKAI] Actualisation automatique");
      }, 400);
    });
  },
};

export default defineViteConfig(async (env) =>
  mergeConfig(await baseConfig(env), {
    plugins: [zenkaiDevReload],
    ...(env.command === "serve" ? {
      server: {
        ...(env.mode === "beta2" ? {
          port: 8081,
          strictPort: true,
        } : {}),
        ...(codespaceHost(env.mode === "beta2" ? 8081 : 8080) ? {
          ws: {
            protocol: "wss" as const,
            host: codespaceHost(env.mode === "beta2" ? 8081 : 8080),
            clientPort: 443,
          },
        } : {}),
      },
    } : {}),

    environments: { client: { build: { rolldownOptions: {
      output: { codeSplitting: { groups: [
        { name: "zod", test: /node_modules\/zod\// }
      ] } }
    } } } }
  })
);
