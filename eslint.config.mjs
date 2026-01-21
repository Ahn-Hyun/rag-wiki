import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Third-party/editor UI code (template import)
    "src/components/tiptap-ui/**",
    "src/components/tiptap-ui-primitive/**",
    "src/components/tiptap-node/**",
    "src/hooks/use-composed-ref.ts",
    "src/hooks/use-is-breakpoint.ts",
    "src/hooks/use-menu-navigation.ts",
  ]),
]);

export default eslintConfig;
