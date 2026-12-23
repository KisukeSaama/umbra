import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { brotliCompress, constants, gzip } from "node:zlib";

import { getRequestListener } from "@hono/node-server";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";

const root = import.meta.dirname;

/**
 * Two builds from one source: `vite build` for what the browser runs, and
 * `vite build --ssr` for the server, in one file with everything it needs but
 * the image library, which is native.
 */
export default defineConfig(({ mode, command, isSsrBuild }) => {
  if (command === "serve")
    // The server half reads its configuration from the process. What is
    // already set wins, as it does in production.
    process.env = { ...loadEnv(mode, root, ""), ...process.env };

  return {
    appType: "custom",
    plugins: [
      serverOnly(),
      react(),
      tailwindcss(),
      umbraServer(),
      isSsrBuild ? null : compressed(),
    ],
    resolve: { alias: { "@": path.join(root, "src") } },
    html: { cspNonce: "%umbra:nonce%" },
    server: { port: 3000 },
    build: isSsrBuild
      ? {
          outDir: "dist/server",
          target: "node24",
          copyPublicDir: false,
          minify: false,
          sourcemap: true,
        }
      : {
          outDir: "dist/client",
          // The policy of the document refuses a font written inside a sheet.
          assetsInlineLimit: 0,
          rolldownOptions: {
            output: {
              codeSplitting: {
                groups: [
                  {
                    // The same from one deployment to the next, so a returning
                    // browser only fetches what Umbra itself changed.
                    name: "framework",
                    test: /node_modules[\\/](react|react-dom|scheduler|react-router|@tanstack|@base-ui|@floating-ui)[\\/]/,
                  },
                ],
              },
            },
          },
        },
    ssr: {
      external: ["sharp"],
      // In development too, so that the plugin above answers for it.
      noExternal: isSsrBuild ? true : ["server-only"],
    },
  };
});

/**
 * Keeps the server out of the browser.
 *
 * A module that says `import "server-only"` opens the database or holds the way
 * to Janus. Reaching one from the interface, however far down, fails the build
 * and names who did it.
 */
function serverOnly(): Plugin {
  const EMPTY = "\0server-only";
  return {
    name: "umbra:server-only",
    enforce: "pre",
    resolveId(source, importer) {
      if (source !== "server-only") return;
      if (this.environment.config.consumer === "client")
        this.error(
          `${path.relative(root, importer ?? "")} is server code, and the interface imports it. Import its types only, or move what is needed to a module of its own.`,
        );
      return EMPTY;
    },
    load: (id) => (id === EMPTY ? "export {}" : undefined),
  };
}

/** Development: the same server as in production, reloaded as it is edited. */
function umbraServer(): Plugin {
  return {
    name: "umbra:server",
    apply: "serve",
    configureServer(server) {
      const load = <Module>(file: string) =>
        server.ssrLoadModule(file) as Promise<Module>;

      // With the first request, and again with the next one if it failed: the
      // database may well be started after this.
      let migrated: Promise<void> | undefined;
      const migrate = () =>
        (migrated ??= load<typeof import("./src/lib/db/boot")>(
          "/src/lib/db/boot.ts",
        )
          .then((boot) => boot.migrateOnStart())
          .catch((error: unknown) => {
            migrated = undefined;
            throw error;
          }));

      // After Vite's own middleware: what is left is a page or a call.
      return () => {
        server.middlewares.use(async (request, response, next) => {
          try {
            await migrate();
            const { createWeb } =
              await load<typeof import("./src/server/web")>(
                "/src/server/web.ts",
              );
            const web = createWeb({
              template: async (url) =>
                server.transformIndexHtml(
                  new URL(url).pathname,
                  await readFile(path.join(root, "index.html"), "utf8"),
                ),
            });
            await getRequestListener(web.fetch)(request, response);
          } catch (error) {
            server.ssrFixStacktrace(error as Error);
            next(error);
          }
        });
      };
    },
  };
}

/** Compresses what is served once, here, rather than on every answer. */
function compressed(): Plugin {
  const brotli = promisify(brotliCompress);
  const zip = promisify(gzip);
  return {
    name: "umbra:compressed",
    apply: "build",
    async closeBundle() {
      const assets = path.join(root, "dist/client/assets");
      const files = (await readdir(assets)).filter((name) =>
        /\.(js|css|svg)$/.test(name),
      );
      await Promise.all(
        files.map(async (name) => {
          const file = path.join(assets, name);
          const content = await readFile(file);
          await Promise.all([
            writeFile(
              `${file}.br`,
              await brotli(content, {
                params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
              }),
            ),
            writeFile(`${file}.gz`, await zip(content, { level: 9 })),
          ]);
        }),
      );
    },
  };
}
