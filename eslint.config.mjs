import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    "public-site/.next/**",
    "public-site/out/**",
    "public-site/next-env.d.ts",
    "var/public-site/**",
    "var/providers/**", // Private credentials, state and exact rollback snapshots.
    "backups/**", // Retained runtime copies and evidence, not project source.
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
