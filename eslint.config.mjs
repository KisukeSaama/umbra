import js from "@eslint/js";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

const SERVER =
  "The interface must not import a value from the server side: import its types only, or put the value in a module of its own, as `@/lib/announcements` does.";

export default defineConfig([
  globalIgnores(["dist/**", "coverage/**"]),
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    plugins: { "jsx-a11y": jsxA11y },
    rules: {
      "jsx-a11y/alt-text": "error",
      "jsx-a11y/aria-props": "error",
      "jsx-a11y/aria-proptypes": "error",
      "jsx-a11y/aria-unsupported-elements": "error",
      "jsx-a11y/role-has-required-aria-props": "error",
      "jsx-a11y/role-supports-aria-props": "error",
      // TypeScript knows which names exist.
      "no-undef": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
    },
  },
  /*
   * The schema never reaches the browser.
   *
   * `src/lib/db/schema.ts` imports Drizzle and names every table and index, and
   * a component importing one value from it puts the whole of that in the
   * bundle: it happened once through the announcement composer, for two lists
   * of words. A type is fine, since it is erased.
   *
   * A module that says `import "server-only"` already fails the build when the
   * interface reaches it (`vite.config.ts`). This says it in the editor, and
   * covers the schema, which cannot say it: `drizzle-kit` loads that file by
   * itself to generate the migrations.
   */
  {
    files: ["src/{client,components,pages}/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "drizzle-orm",
                "drizzle-orm/*",
                "@/lib/db",
                "@/lib/db/*",
                "@/lib/auth/*",
                "@/lib/env",
                "@/lib/i18n/server",
                "@/lib/request-context",
                "@/server/*",
              ],
              allowTypeImports: true,
              message: SERVER,
            },
          ],
        },
      ],
    },
  },
]);
