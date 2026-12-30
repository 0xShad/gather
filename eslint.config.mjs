import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";
import prettierConfig from "eslint-config-prettier";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  {
    ignores: [".next/**", "out/**", "build/**", "coverage/**", "node_modules/**", "next-env.d.ts"],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    // App Router pages & API Route Handlers must never import Prisma or the DB layer directly.
    files: ["src/app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@prisma/client", "@prisma/client/*", "**/node_modules/@prisma/**"],
              message:
                "App Router pages and Route Handlers must not import Prisma directly. Call src/server/modules/*.",
            },
            {
              group: ["@/server/db", "@/server/db/*", "**/server/db", "**/server/db/**"],
              message:
                "App Router pages and Route Handlers must not access the database layer directly. Call src/server/modules/*.",
            },
          ],
        },
      ],
    },
  },
  {
    // Client components and shared UI helpers must never import server internals or Prisma.
    files: ["src/components/**/*.{ts,tsx}", "src/lib/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@prisma/client", "@prisma/client/*"],
              message: "UI components and client libs must not import Prisma.",
            },
            {
              group: ["@/server", "@/server/*", "**/server/**"],
              message:
                "UI components and client libs must not import server-only modules. Use /api/v1/*.",
            },
          ],
        },
      ],
    },
  },
  {
    // Server domain modules must not depend on App Router pages or UI components.
    files: ["src/server/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/app", "@/app/*", "@/components", "@/components/*"],
              message: "Server modules must not import from UI components or App Router pages.",
            },
          ],
        },
      ],
    },
  },
  prettierConfig,
];

export default eslintConfig;
