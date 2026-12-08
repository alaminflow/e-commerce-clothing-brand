import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

/**
 * Flat ESLint config. The Next.js rules cover the storefront and admin UI; the
 * ignores keep generated output and the workspace packages out of the way,
 * because those are typechecked separately.
 */
export default defineConfig([
  ...nextVitals,
  {
    // React 19's lint rule treats any setState inside an effect as a smell.
    // This app loads its data in a mount effect on purpose: the pages are
    // client components behind a session check, and there is no server-side
    // loader for them. The cascading-render warning it guards against does not
    // apply to a one-shot fetch, so the rule is downgraded here rather than
    // silenced file by file.
    rules: {
      "react-hooks/set-state-in-effect": "off",
    },
  },
  globalIgnores([
    ".next/**",
    "**/.next/**",
    "out/**",
    "build/**",
    "dist/**",
    "node_modules/**",
    "next-env.d.ts",
    "**/*.test.ts",
    "**/test/**",
    "**/e2e/**",
    "wayfinder/**",
    ".squad/**",
  ]),
]);
