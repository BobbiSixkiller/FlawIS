import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

import serverRouteComposition from "./eslint/server-route-composition.mjs";

const routeEntries =
  "src/app/**/{page,layout,template,default,loading,not-found,global-not-found,forbidden,unauthorized}.{js,jsx,ts,tsx}";

export default defineConfig([
  ...nextCoreWebVitals,
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/icon.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@heroicons/react", "@heroicons/react/**"],
              message:
                "Use Icon from @/components/icon so the icon provider stays centralized.",
            },
          ],
        },
      ],
    },
  },
  {
    files: [routeEntries],
    ignores: ["src/app/**/_*/**"],
    plugins: {
      flawis: { rules: { "server-route-composition": serverRouteComposition } },
    },
    rules: { "flawis/server-route-composition": "error" },
  },
  {
    files: ["src/app/**/*.{js,jsx,ts,tsx}"],
    ignores: [
      routeEntries,
      "src/app/**/_components/**",
      "src/app/**/{error,global-error,route}.{js,jsx,ts,tsx}",
      "src/app/**/{icon,apple-icon,opengraph-image,twitter-image}*([0-9]).{js,jsx,ts,tsx}",
    ],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Program:has(JSXElement), Program:has(JSXFragment)",
          message:
            "Place extracted feature components in the owning route’s _components folder. Put cross-feature controls in src/components.",
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "playwright/.auth/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
    "src/lib/graphql/generated/**",
  ]),
]);
